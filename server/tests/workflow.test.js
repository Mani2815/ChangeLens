import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Project } from '../src/models/index.js';
import { clearTestDatabase, connectTestDatabase, disconnectTestDatabase } from './setup/testDb.js';

const app = createApp({ environment: 'test' });

async function setupTalentHubTopology() {
  const projRes = await request(app)
    .post('/api/projects')
    .send({ name: 'TalentHub', description: 'Hiring Management Platform' });
  expect(projRes.status).toBe(201);
  const project = projRes.body.data;

  const serviceDefs = [
    { name: 'Candidate Portal', type: 'frontend', criticality: 'high' },
    { name: 'Admin Dashboard', type: 'frontend', criticality: 'medium' },
    { name: 'Auth API', type: 'backend', criticality: 'critical' },
    { name: 'Hiring API', type: 'backend', criticality: 'high' },
    { name: 'User Database', type: 'database', criticality: 'critical' },
    { name: 'Email Service', type: 'external_service', criticality: 'medium' },
  ];

  const byName = {};
  for (const def of serviceDefs) {
    const res = await request(app).post(`/api/projects/${project._id}/services`).send(def);
    expect(res.status).toBe(201);
    byName[def.name] = res.body.data;
  }

  const edges = [
    ['Candidate Portal', 'Auth API', 'API'],
    ['Candidate Portal', 'Hiring API', 'API'],
    ['Admin Dashboard', 'Auth API', 'API'],
    ['Admin Dashboard', 'Hiring API', 'API'],
    ['Auth API', 'User Database', 'data'],
    ['Hiring API', 'User Database', 'data'],
    ['Hiring API', 'Email Service', 'integration'],
  ];

  for (const [source, target, type] of edges) {
    const res = await request(app).post(`/api/projects/${project._id}/dependencies`).send({
      sourceServiceId: byName[source]._id,
      targetServiceId: byName[target]._id,
      type,
    });
    expect(res.status).toBe(201);
  }

  return { project, services: byName };
}

describe('Phase 4 end-to-end impact analysis, readiness, approval & Phase 3A follow-ups', () => {
  beforeAll(async () => {
    await connectTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('executes the complete 14-step TalentHub validation and approval lifecycle', async () => {
    const { project, services } = await setupTalentHubTopology();
    const userDb = services['User Database'];

    // Create draft database schema change request.
    const crRes = await request(app).post(`/api/projects/${project._id}/changes`).send({
      targetServiceId: userDb._id,
      title: 'Add MFA recovery metadata',
      description: 'Adds optional recovery fields to user documents.',
      changeType: 'database_schema_change',
      priority: 'high',
    });
    expect(crRes.status).toBe(201);
    const changeId = crRes.body.data._id;
    expect(crRes.body.data.status).toBe('draft');

    // Run impact analysis -> 2 direct, 2 indirect, 5 mandatory checks.
    const analyzeRes = await request(app).post(`/api/changes/${changeId}/analyze`);
    expect(analyzeRes.status).toBe(200);
    const analysis = analyzeRes.body.data;
    expect(analysis.status).toBe('in_review');
    expect(analysis.analysisStale).toBe(false);
    expect(analysis.hasCycle).toBe(false);
    expect(analysis.directCount).toBe(2);
    expect(analysis.indirectCount).toBe(2);
    expect(analysis.totalAffectedCount).toBe(4);
    expect(analysis.directImpacts.map((i) => i.service.name)).toEqual(['Auth API', 'Hiring API']);
    expect(analysis.indirectImpacts.map((i) => i.service.name)).toEqual([
      'Admin Dashboard',
      'Candidate Portal',
    ]);
    expect(analysis.validationSummary.requiredChecks).toBe(5);

    // Repeating analysis on unchanged graph is idempotent (no duplicate checks).
    const repeatRes = await request(app).post(`/api/changes/${changeId}/analyze`);
    expect(repeatRes.status).toBe(200);
    expect(repeatRes.body.data.validationSummary.totalChecks).toBe(5);
    expect(repeatRes.body.data.validationSummary.addedCount).toBe(0);

    // Approval blocked while checks are pending.
    const pendingApprove = await request(app).post(`/api/changes/${changeId}/approve`);
    expect(pendingApprove.status).toBe(409);
    expect(pendingApprove.body.error.code).toBe('APPROVAL_BLOCKED');

    // Generated checks cannot be deleted, converted to optional, or renamed.
    const checksRes = await request(app).get(`/api/changes/${changeId}/checks`);
    const checks = checksRes.body.data;
    expect(checks).toHaveLength(5);
    expect(checks.every((c) => c.source === 'generated' && c.required === true)).toBe(true);

    expect(
      (await request(app).delete(`/api/changes/${changeId}/checks/${checks[0]._id}`)).status
    ).toBe(409);
    expect(
      (
        await request(app)
          .patch(`/api/changes/${changeId}/checks/${checks[0]._id}`)
          .send({ required: false })
      ).status
    ).toBe(409);
    expect(
      (
        await request(app)
          .patch(`/api/changes/${changeId}/checks/${checks[0]._id}`)
          .send({ title: 'Tampered title' })
      ).status
    ).toBe(409);

    // Record one failed check -> readiness blocked.
    const failRes = await request(app)
      .patch(`/api/changes/${changeId}/checks/${checks[0]._id}`)
      .send({ status: 'failed', actualResult: 'Observed timeout during verification.' });
    expect(failRes.status).toBe(200);

    const readinessAfterFail = await request(app).get(`/api/changes/${changeId}/readiness`);
    expect(readinessAfterFail.status).toBe(200);
    expect(readinessAfterFail.body.data.failedRequired).toBe(1);
    expect(readinessAfterFail.body.data.readyForApproval).toBe(false);

    // Verify dashboard reflects live impact & readiness analytics.
    const dashRes = await request(app).get(`/api/projects/${project._id}/dashboard`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.impactSummary).toMatchObject({
      analyzedChanges: 1,
      staleAnalyses: 0,
      directImpactsTotal: 2,
      indirectImpactsTotal: 2,
      uniqueImpactedServices: 4,
    });
    expect(dashRes.body.data.readinessCounts).toEqual({
      readyForApproval: 0,
      blocked: 1,
      awaitingAnalysis: 0,
    });

    // Record fresh passed results for all 5 mandatory checks.
    for (const check of checks) {
      const passRes = await request(app)
        .patch(`/api/changes/${changeId}/checks/${check._id}`)
        .send({ status: 'passed', actualResult: 'Manually verified successfully.' });
      expect(passRes.status).toBe(200);
    }

    const readyRes = await request(app).get(`/api/changes/${changeId}/readiness`);
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.data.percentage).toBe(100);
    expect(readyRes.body.data.readyForApproval).toBe(true);
    expect(readyRes.body.data.blockingReasons).toEqual([]);

    // Reject unknown body fields on approve.
    const badApproveBody = await request(app)
      .post(`/api/changes/${changeId}/approve`)
      .send({ status: 'approved' });
    expect(badApproveBody.status).toBe(400);

    // Approve change successfully.
    const approveRes = await request(app).post(`/api/changes/${changeId}/approve`);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.changeRequest.status).toBe('approved');
    expect(approveRes.body.data.changeRequest.approvedAt).toBeTruthy();

    // Approved change is strictly immutable (re-analyze, edit, delete, check update, double approve).
    expect((await request(app).post(`/api/changes/${changeId}/analyze`)).status).toBe(409);
    expect(
      (await request(app).patch(`/api/changes/${changeId}`).send({ title: 'Mutated' })).status
    ).toBe(409);
    expect((await request(app).delete(`/api/changes/${changeId}`)).status).toBe(409);
    expect((await request(app).post(`/api/changes/${changeId}/approve`)).status).toBe(409);
    expect(
      (
        await request(app)
          .patch(`/api/changes/${changeId}/checks/${checks[0]._id}`)
          .send({ status: 'failed', actualResult: 'Late failure' })
      ).status
    ).toBe(409);

    const historyActions = approveRes.body.data.changeRequest.activityHistory.map((e) => e.action);
    expect(historyActions).toContain('change_request_created');
    expect(historyActions).toContain('impact_analysis_completed');
    expect(historyActions).toContain('validation_checks_generated');
    expect(historyActions).toContain('status_changed');
    expect(historyActions).toContain('change_request_approved');
  });

  it('detects stale snapshots after graph mutations, blocks approval, and resets checks on reanalysis', async () => {
    const { project, services } = await setupTalentHubTopology();
    const userDb = services['User Database'];

    const crRes = await request(app).post(`/api/projects/${project._id}/changes`).send({
      targetServiceId: userDb._id,
      title: 'Update user indexes',
      description: 'Add compound index for search performance.',
      changeType: 'database_schema_change',
    });
    const changeId = crRes.body.data._id;

    await request(app).post(`/api/changes/${changeId}/analyze`);
    const checksBefore = (await request(app).get(`/api/changes/${changeId}/checks`)).body.data;

    for (const check of checksBefore) {
      await request(app)
        .patch(`/api/changes/${changeId}/checks/${check._id}`)
        .send({ status: 'passed', actualResult: 'Verified before graph change.' });
    }

    // Add a new dependent service after analysis -> snapshot becomes stale.
    const auditRes = await request(app).post(`/api/projects/${project._id}/services`).send({
      name: 'Audit Worker',
      type: 'infrastructure',
      criticality: 'high',
    });
    await request(app).post(`/api/projects/${project._id}/dependencies`).send({
      sourceServiceId: auditRes.body.data._id,
      targetServiceId: userDb._id,
      type: 'data',
    });

    const staleReadiness = await request(app).get(`/api/changes/${changeId}/readiness`);
    expect(staleReadiness.status).toBe(200);
    expect(staleReadiness.body.data.analysisStale).toBe(true);
    expect(staleReadiness.body.data.readyForApproval).toBe(false);

    // Even with 100% previously passed checks, approval must be rejected.
    const blockedApprove = await request(app).post(`/api/changes/${changeId}/approve`);
    expect(blockedApprove.status).toBe(409);
    expect(blockedApprove.body.error.code).toBe('APPROVAL_BLOCKED');

    // Reanalyze -> resets prior check results and adds mandatory check for Audit Worker.
    const reanalyze = await request(app).post(`/api/changes/${changeId}/analyze`);
    expect(reanalyze.status).toBe(200);
    expect(reanalyze.body.data.analysisStale).toBe(false);
    expect(reanalyze.body.data.directCount).toBe(3);
    expect(reanalyze.body.data.validationSummary.totalChecks).toBe(6);
    expect(reanalyze.body.data.validationSummary.resetCount).toBe(5);
    expect(reanalyze.body.data.validationSummary.addedCount).toBe(1);

    const freshChecks = (await request(app).get(`/api/changes/${changeId}/checks`)).body.data;
    expect(freshChecks.every((c) => c.status === 'pending' && c.actualResult === '')).toBe(true);
  });

  it('addresses Phase 3A follow-ups: no-op service update, criticality update, and unknown PATCH fields', async () => {
    const { project, services } = await setupTalentHubTopology();
    const authApi = services['Auth API'];

    const revBefore = (await Project.findById(project._id).lean()).graphRevision;

    // No-op update with identical name/type must not increment graphRevision.
    const noopRes = await request(app)
      .patch(`/api/services/${authApi._id}`)
      .send({ name: authApi.name, type: authApi.type });
    expect(noopRes.status).toBe(200);
    expect((await Project.findById(project._id).lean()).graphRevision).toBe(revBefore);

    // Criticality update does not alter topology or templates -> no revision bump.
    const critRes = await request(app)
      .patch(`/api/services/${authApi._id}`)
      .send({ criticality: 'medium' });
    expect(critRes.status).toBe(200);
    expect((await Project.findById(project._id).lean()).graphRevision).toBe(revBefore);

    // Unknown body field on PATCH must return 400 VALIDATION_ERROR.
    const unknownRes = await request(app)
      .patch(`/api/services/${authApi._id}`)
      .send({ unknownField: 'should-fail' });
    expect(unknownRes.status).toBe(400);
    expect(unknownRes.body.error.code).toBe('VALIDATION_ERROR');
  });
});
