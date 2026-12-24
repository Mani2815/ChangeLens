import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { ChangeRequest, Project } from '../src/models/index.js';
import { clearTestDatabase, connectTestDatabase, disconnectTestDatabase } from './setup/testDb.js';

const app = createApp({ environment: 'test' });
const MISSING_ID = () => new mongoose.Types.ObjectId().toString();

async function createProject(overrides = {}) {
  const res = await request(app)
    .post('/api/projects')
    .send({
      name: overrides.name ?? 'Payments Platform',
      description: overrides.description ?? 'Core billing services',
      ...overrides,
    });
  expect(res.status).toBe(201);
  return res.body.data;
}

async function createService(projectId, overrides = {}) {
  const res = await request(app)
    .post(`/api/projects/${projectId}/services`)
    .send({
      name: overrides.name ?? 'Orders API',
      type: overrides.type ?? 'backend',
      criticality: overrides.criticality ?? 'high',
      description: overrides.description ?? 'Order orchestration service',
      ...overrides,
    });
  expect(res.status).toBe(201);
  return res.body.data;
}

describe('ChangeLens REST API integration tests', () => {
  beforeAll(async () => {
    await connectTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  describe('General validation and error envelope', () => {
    it('rejects malformed ObjectIds and unknown query/body fields consistently', async () => {
      const badIdRes = await request(app).get('/api/projects/not-an-object-id');
      expect(badIdRes.status).toBe(400);
      expect(badIdRes.body.success).toBe(false);
      expect(badIdRes.body.error.code).toBe('VALIDATION_ERROR');
      expect(Array.isArray(badIdRes.body.error.details)).toBe(true);

      const unknownQueryRes = await request(app).get('/api/projects?limit=999');
      expect(unknownQueryRes.status).toBe(400);
      expect(unknownQueryRes.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 404 for nonexistent resources and leaves Phase 4 routes unimplemented', async () => {
      const projectRes = await request(app).get(`/api/projects/${MISSING_ID()}`);
      expect(projectRes.status).toBe(404);
      expect(projectRes.body.error.code).toBe('PROJECT_NOT_FOUND');

      const analyzeRes = await request(app).post(`/api/changes/${MISSING_ID()}/analyze`);
      expect(analyzeRes.status).toBe(404);
      expect(analyzeRes.body.error.code).toBe('CHANGE_REQUEST_NOT_FOUND');
    });
  });

  describe('Projects API', () => {
    it('supports full create, list, filter, get, update, and delete lifecycle', async () => {
      const created = await createProject({
        name: '  TalentHub  ',
        description: 'Hiring platform',
      });
      expect(created.name).toBe('TalentHub');
      expect(created.nameNormalized).toBeUndefined();
      expect(created.graphRevision).toBe(0);

      const listRes = await request(app).get('/api/projects?search=talent');
      expect(listRes.status).toBe(200);
      expect(listRes.body.data).toHaveLength(1);

      const regexSafeRes = await request(app).get('/api/projects?search=talent.*');
      expect(regexSafeRes.status).toBe(200);
      expect(regexSafeRes.body.data).toHaveLength(0);

      const getRes = await request(app).get(`/api/projects/${created._id}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.data.counts).toEqual({
        services: 0,
        dependencies: 0,
        changeRequests: 0,
      });

      const patchRes = await request(app)
        .patch(`/api/projects/${created._id}`)
        .send({ name: 'TalentHub Core', status: 'archived' });
      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.name).toBe('TalentHub Core');
      expect(patchRes.body.data.status).toBe('archived');

      const deleteRes = await request(app).delete(`/api/projects/${created._id}`);
      expect(deleteRes.status).toBe(200);

      const afterDelete = await request(app).get(`/api/projects/${created._id}`);
      expect(afterDelete.status).toBe(404);
    });

    it('rejects duplicate names, protected fields, invalid input, and deleting populated projects', async () => {
      const project = await createProject({ name: 'Billing' });

      const dupRes = await request(app).post('/api/projects').send({ name: '  billing  ' });
      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error.code).toBe('DUPLICATE_RESOURCE');

      const protectedRes = await request(app)
        .patch(`/api/projects/${project._id}`)
        .send({ graphRevision: 99 });
      expect(protectedRes.status).toBe(400);
      expect(protectedRes.body.error.code).toBe('VALIDATION_ERROR');

      const invalidStatus = await request(app)
        .post('/api/projects')
        .send({ name: 'Valid Name', status: 'deleted' });
      expect(invalidStatus.status).toBe(400);

      await createService(project._id, { name: 'Invoice API', type: 'backend' });
      const deleteBlocked = await request(app).delete(`/api/projects/${project._id}`);
      expect(deleteBlocked.status).toBe(409);
      expect(deleteBlocked.body.error.code).toBe('PROJECT_IN_USE');
    });
  });

  describe('Services API', () => {
    it('supports CRUD, filtering, safe graphRevision increments, and blocks cross-project moves', async () => {
      const project = await createProject({ name: 'Commerce' });
      const svc = await createService(project._id, {
        name: 'Checkout Web',
        type: 'frontend',
        criticality: 'high',
      });
      expect(svc.nameNormalized).toBeUndefined();

      let projAfterCreate = await Project.findById(project._id).lean();
      expect(projAfterCreate.graphRevision).toBe(1);

      const listRes = await request(app).get(
        `/api/projects/${project._id}/services?type=frontend&criticality=high&search=check`
      );
      expect(listRes.status).toBe(200);
      expect(listRes.body.data).toHaveLength(1);

      const moveRes = await request(app)
        .patch(`/api/services/${svc._id}`)
        .send({ projectId: MISSING_ID() });
      expect(moveRes.status).toBe(400);

      const patchRes = await request(app)
        .patch(`/api/services/${svc._id}`)
        .send({ criticality: 'critical', description: 'Updated web client' });
      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.criticality).toBe('critical');

      // Criticality and description changes are not topology-relevant -> graphRevision stays 1.
      projAfterCreate = await Project.findById(project._id).lean();
      expect(projAfterCreate.graphRevision).toBe(1);

      const getRes = await request(app).get(`/api/services/${svc._id}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.data.counts).toEqual({
        dependsOn: 0,
        dependents: 0,
        changeRequests: 0,
      });

      const deleteRes = await request(app).delete(`/api/services/${svc._id}`);
      expect(deleteRes.status).toBe(200);
    });

    it('rejects duplicate services, invalid types, missing project, and deleting referenced services', async () => {
      const missingProjRes = await request(app)
        .post(`/api/projects/${MISSING_ID()}/services`)
        .send({ name: 'Orphan API', type: 'backend' });
      expect(missingProjRes.status).toBe(404);

      const project = await createProject({ name: 'Catalog' });
      const svcA = await createService(project._id, { name: 'Auth API', type: 'backend' });
      const svcB = await createService(project._id, { name: 'User DB', type: 'database' });

      const dupRes = await request(app)
        .post(`/api/projects/${project._id}/services`)
        .send({ name: 'auth api', type: 'backend' });
      expect(dupRes.status).toBe(409);

      const badTypeRes = await request(app)
        .post(`/api/projects/${project._id}/services`)
        .send({ name: 'Queue', type: 'serverless' });
      expect(badTypeRes.status).toBe(400);

      // Reference svcA and svcB with a dependency -> deletion blocked.
      await request(app).post(`/api/projects/${project._id}/dependencies`).send({
        sourceServiceId: svcA._id,
        targetServiceId: svcB._id,
        type: 'data',
      });

      const delBlocked = await request(app).delete(`/api/services/${svcB._id}`);
      expect(delBlocked.status).toBe(409);
      expect(delBlocked.body.error.code).toBe('SERVICE_IN_USE');
    });
  });

  describe('Dependencies API', () => {
    it('creates, lists populated graph data, allows cycles, deletes edges, and bumps graphRevision', async () => {
      const project = await createProject({ name: 'Topology' });
      const apiA = await createService(project._id, { name: 'Service A', type: 'backend' });
      const apiB = await createService(project._id, { name: 'Service B', type: 'backend' });

      const beforeRev = (await Project.findById(project._id).lean()).graphRevision;

      const edge1Res = await request(app).post(`/api/projects/${project._id}/dependencies`).send({
        sourceServiceId: apiA._id,
        targetServiceId: apiB._id,
        type: 'API',
        description: 'A calls B',
      });
      expect(edge1Res.status).toBe(201);
      expect(edge1Res.body.data.sourceService.name).toBe('Service A');
      expect(edge1Res.body.data.targetService.name).toBe('Service B');

      // Reverse edge B -> A (circular) must be permitted.
      const edge2Res = await request(app).post(`/api/projects/${project._id}/dependencies`).send({
        sourceServiceId: apiB._id,
        targetServiceId: apiA._id,
        type: 'integration',
      });
      expect(edge2Res.status).toBe(201);

      const listRes = await request(app).get(`/api/projects/${project._id}/dependencies`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data).toHaveLength(2);
      expect(listRes.body.data[0].sourceService).toMatchObject({ name: 'Service A' });
      expect(listRes.body.data[0].targetService).toMatchObject({ name: 'Service B' });

      const afterAddRev = (await Project.findById(project._id).lean()).graphRevision;
      expect(afterAddRev).toBe(beforeRev + 2);

      const delRes = await request(app).delete(`/api/dependencies/${edge1Res.body.data._id}`);
      expect(delRes.status).toBe(200);

      const afterDelRev = (await Project.findById(project._id).lean()).graphRevision;
      expect(afterDelRev).toBe(beforeRev + 3);
    });

    it('rejects duplicate, self, missing, and cross-project dependencies', async () => {
      const proj1 = await createProject({ name: 'Proj 1' });
      const proj2 = await createProject({ name: 'Proj 2' });
      const s1 = await createService(proj1._id, { name: 'Gateway', type: 'backend' });
      const s2 = await createService(proj1._id, { name: 'DB', type: 'database' });
      const sOther = await createService(proj2._id, { name: 'External API', type: 'backend' });

      const selfRes = await request(app).post(`/api/projects/${proj1._id}/dependencies`).send({
        sourceServiceId: s1._id,
        targetServiceId: s1._id,
        type: 'API',
      });
      expect(selfRes.status).toBe(400);

      const missingRes = await request(app).post(`/api/projects/${proj1._id}/dependencies`).send({
        sourceServiceId: s1._id,
        targetServiceId: MISSING_ID(),
        type: 'API',
      });
      expect(missingRes.status).toBe(404);

      const crossRes = await request(app).post(`/api/projects/${proj1._id}/dependencies`).send({
        sourceServiceId: s1._id,
        targetServiceId: sOther._id,
        type: 'API',
      });
      expect(crossRes.status).toBe(400);
      expect(crossRes.body.error.code).toBe('CROSS_PROJECT_REFERENCE');

      await request(app).post(`/api/projects/${proj1._id}/dependencies`).send({
        sourceServiceId: s1._id,
        targetServiceId: s2._id,
        type: 'data',
      });

      const dupRes = await request(app).post(`/api/projects/${proj1._id}/dependencies`).send({
        sourceServiceId: s1._id,
        targetServiceId: s2._id,
        type: 'API',
      });
      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error.code).toBe('DUPLICATE_RESOURCE');
    });
  });

  describe('Change Requests & Validation Checks API', () => {
    it('manages draft change requests, blocks protected fields and approved edits, and invalidates stale checks on retarget', async () => {
      const proj1 = await createProject({ name: 'Platform A' });
      const proj2 = await createProject({ name: 'Platform B' });
      const target1 = await createService(proj1._id, { name: 'User DB', type: 'database' });
      const target2 = await createService(proj1._id, { name: 'Auth API', type: 'backend' });
      const foreign = await createService(proj2._id, { name: 'Other DB', type: 'database' });

      const crossTargetRes = await request(app).post(`/api/projects/${proj1._id}/changes`).send({
        targetServiceId: foreign._id,
        title: 'Cross-project change',
        description: 'Should fail validation.',
        changeType: 'database_schema_change',
      });
      expect(crossTargetRes.status).toBe(400);
      expect(crossTargetRes.body.error.code).toBe('CROSS_PROJECT_REFERENCE');

      const createRes = await request(app).post(`/api/projects/${proj1._id}/changes`).send({
        targetServiceId: target1._id,
        title: 'Add recovery email field',
        description: 'Nullable column for account recovery.',
        changeType: 'database_schema_change',
        priority: 'high',
      });
      expect(createRes.status).toBe(201);
      const changeId = createRes.body.data._id;
      expect(createRes.body.data.status).toBe('draft');
      expect(createRes.body.data.impactSnapshot).toBeNull();
      expect(createRes.body.data.activityHistory).toHaveLength(1);
      expect(createRes.body.data.activityHistory[0].action).toBe('change_request_created');

      // Reject protected fields (status, approvedAt, impactSnapshot, activityHistory).
      for (const badBody of [
        { status: 'approved' },
        { approvedAt: new Date().toISOString() },
        { impactSnapshot: null },
        { activityHistory: [] },
      ]) {
        const res = await request(app).patch(`/api/changes/${changeId}`).send(badBody);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }

      // Add a check on the target service before impact analysis.
      const checkRes = await request(app).post(`/api/changes/${changeId}/checks`).send({
        serviceId: target1._id,
        title: 'Verify migration rollback',
        expectedResult: 'Rollback leaves table clean.',
      });
      expect(checkRes.status).toBe(201);
      const checkId = checkRes.body.data._id;
      expect(checkRes.body.data.status).toBe('pending');
      expect(checkRes.body.data.required).toBe(true);

      // Before impact analysis, checks for non-target services are rejected.
      const otherCheckRes = await request(app).post(`/api/changes/${changeId}/checks`).send({
        serviceId: target2._id,
        title: 'Non-target check',
      });
      expect(otherCheckRes.status).toBe(400);
      expect(otherCheckRes.body.error.code).toBe('CHECK_SERVICE_NOT_ALLOWED');

      // Passed/failed without actualResult must fail.
      const missingResultRes = await request(app)
        .patch(`/api/changes/${changeId}/checks/${checkId}`)
        .send({ status: 'passed' });
      expect(missingResultRes.status).toBe(400);

      // Invalid status enum must fail.
      const badCheckStatus = await request(app)
        .patch(`/api/changes/${changeId}/checks/${checkId}`)
        .send({ status: 'skipped', actualResult: 'N/A' });
      expect(badCheckStatus.status).toBe(400);

      // Valid pass update with actualResult.
      const passRes = await request(app).patch(`/api/changes/${changeId}/checks/${checkId}`).send({
        status: 'passed',
        actualResult: 'Verified rollback on staging snapshot.',
      });
      expect(passRes.status).toBe(200);
      expect(passRes.body.data.status).toBe('passed');
      expect(passRes.body.data.verifiedAt).toBeTruthy();

      // List checks.
      const checksList = await request(app).get(`/api/changes/${changeId}/checks`);
      expect(checksList.status).toBe(200);
      expect(checksList.body.data).toHaveLength(1);

      // Retargeting change clears old checks conservatively.
      const retargetRes = await request(app)
        .patch(`/api/changes/${changeId}`)
        .send({ targetServiceId: target2._id, title: 'Updated target title' });
      expect(retargetRes.status).toBe(200);
      expect(retargetRes.body.data.validationChecks).toHaveLength(0);

      // Re-add and delete a check to confirm deletion + activity trail.
      const tempCheck = await request(app).post(`/api/changes/${changeId}/checks`).send({
        serviceId: target2._id,
        title: 'Temporary manual check',
      });
      expect(tempCheck.status).toBe(201);
      const delCheckRes = await request(app).delete(
        `/api/changes/${changeId}/checks/${tempCheck.body.data._id}`
      );
      expect(delCheckRes.status).toBe(200);

      // Confirm activity history recorded all mutations.
      const refreshed = await request(app).get(`/api/changes/${changeId}`);
      const actions = refreshed.body.data.activityHistory.map((e) => e.action);
      expect(actions).toContain('change_request_created');
      expect(actions).toContain('validation_check_added');
      expect(actions).toContain('validation_check_updated');
      expect(actions).toContain('validation_check_deleted');

      // Filter list endpoint.
      const filtered = await request(app).get(
        `/api/projects/${proj1._id}/changes?status=draft&changeType=database_schema_change&priority=high`
      );
      expect(filtered.status).toBe(200);
      expect(filtered.body.data).toHaveLength(1);

      // Draft deletion succeeds.
      const delDraftRes = await request(app).delete(`/api/changes/${changeId}`);
      expect(delDraftRes.status).toBe(200);
    });

    it('rejects modifying or deleting approved change requests and checking on them', async () => {
      const project = await createProject({ name: 'Immutable' });
      const svc = await createService(project._id, { name: 'Ledger DB', type: 'database' });
      const createRes = await request(app).post(`/api/projects/${project._id}/changes`).send({
        targetServiceId: svc._id,
        title: 'Approved change fixture',
        description: 'Simulates an approved record.',
        changeType: 'bug_fix',
      });
      const changeId = createRes.body.data._id;

      await ChangeRequest.findByIdAndUpdate(changeId, {
        $set: { status: 'approved', approvedAt: new Date() },
      });

      expect(
        (await request(app).patch(`/api/changes/${changeId}`).send({ title: 'Edit' })).status
      ).toBe(409);
      expect((await request(app).delete(`/api/changes/${changeId}`)).status).toBe(409);
      expect(
        (
          await request(app)
            .post(`/api/changes/${changeId}/checks`)
            .send({ serviceId: svc._id, title: 'Late check' })
        ).status
      ).toBe(409);
    });
  });

  describe('Dashboard API', () => {
    it('returns zeroed metrics for an empty project and accurate aggregations for populated projects', async () => {
      const project = await createProject({ name: 'Dashboard Test' });

      const emptyRes = await request(app).get(`/api/projects/${project._id}/dashboard`);
      expect(emptyRes.status).toBe(200);
      expect(emptyRes.body.data.totals).toEqual({
        services: 0,
        dependencies: 0,
        changeRequests: 0,
      });
      expect(emptyRes.body.data.changesByStatus).toEqual({
        draft: 0,
        in_review: 0,
        approved: 0,
      });
      expect(emptyRes.body.data.changesByPriority).toEqual({
        low: 0,
        medium: 0,
        high: 0,
        critical: 0,
      });
      expect(emptyRes.body.data.validationChecksByStatus).toEqual({
        pending: 0,
        passed: 0,
        failed: 0,
      });
      expect(emptyRes.body.data.recentActivity).toEqual([]);
      expect(emptyRes.body.data.impactSummary).toEqual({
        analyzedChanges: 0,
        staleAnalyses: 0,
        directImpactsTotal: 0,
        indirectImpactsTotal: 0,
        uniqueImpactedServices: 0,
      });
      expect(emptyRes.body.data.validationProgress).toEqual({
        totalChecks: 0,
        totalRequired: 0,
        passedRequired: 0,
        failedRequired: 0,
        pendingRequired: 0,
        percentage: 0,
      });
      expect(emptyRes.body.data.readinessCounts).toEqual({
        readyForApproval: 0,
        blocked: 0,
        awaitingAnalysis: 0,
      });

      // Populate project.
      const web = await createService(project._id, { name: 'Web App', type: 'frontend' });
      const api = await createService(project._id, { name: 'Core API', type: 'backend' });
      await request(app).post(`/api/projects/${project._id}/dependencies`).send({
        sourceServiceId: web._id,
        targetServiceId: api._id,
        type: 'API',
      });

      const cr1 = await request(app).post(`/api/projects/${project._id}/changes`).send({
        targetServiceId: api._id,
        title: 'API rate limit update',
        description: 'Adjust burst limits.',
        changeType: 'configuration_change',
        priority: 'high',
      });
      const cr2 = await request(app).post(`/api/projects/${project._id}/changes`).send({
        targetServiceId: web._id,
        title: 'UI copy tweak',
        description: 'Clarify error message.',
        changeType: 'feature_enhancement',
        priority: 'low',
      });

      const c1 = await request(app).post(`/api/changes/${cr1.body.data._id}/checks`).send({
        serviceId: api._id,
        title: 'Verify 429 response',
      });
      await request(app)
        .patch(`/api/changes/${cr1.body.data._id}/checks/${c1.body.data._id}`)
        .send({ status: 'passed', actualResult: 'Returned 429 after burst.' });

      await request(app).post(`/api/changes/${cr2.body.data._id}/checks`).send({
        serviceId: web._id,
        title: 'Inspect updated message',
      });

      const popRes = await request(app).get(`/api/projects/${project._id}/dashboard`);
      expect(popRes.status).toBe(200);
      expect(popRes.body.data.totals).toEqual({
        services: 2,
        dependencies: 1,
        changeRequests: 2,
      });
      expect(popRes.body.data.changesByStatus).toEqual({ draft: 2, in_review: 0, approved: 0 });
      expect(popRes.body.data.changesByPriority).toEqual({
        low: 1,
        medium: 0,
        high: 1,
        critical: 0,
      });
      expect(popRes.body.data.validationChecksByStatus).toEqual({
        pending: 1,
        passed: 1,
        failed: 0,
      });
      expect(popRes.body.data.recentActivity.length).toBeGreaterThanOrEqual(4);
    });
  });
});
