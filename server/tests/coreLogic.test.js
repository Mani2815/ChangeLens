import { describe, expect, it } from 'vitest';
import {
  analyzeDependencyImpact,
  POTENTIAL_IMPACT_DISCLAIMER,
} from '../src/services/impactAnalysis.service.js';
import {
  buildGeneratedChecks,
  reconcileValidationChecks,
} from '../src/services/validationChecklist.service.js';
import { calculateReadiness } from '../src/services/readiness.service.js';

const talentHubServices = [
  { _id: 'svc-candidate', name: 'Candidate Portal', type: 'frontend', criticality: 'high' },
  { _id: 'svc-admin', name: 'Admin Dashboard', type: 'frontend', criticality: 'medium' },
  { _id: 'svc-auth', name: 'Auth API', type: 'backend', criticality: 'critical' },
  { _id: 'svc-hiring', name: 'Hiring API', type: 'backend', criticality: 'high' },
  { _id: 'svc-userdb', name: 'User Database', type: 'database', criticality: 'critical' },
  { _id: 'svc-email', name: 'Email Service', type: 'external_service', criticality: 'medium' },
];

// A -> B means service A depends on service B.
const talentHubDeps = [
  { sourceServiceId: 'svc-candidate', targetServiceId: 'svc-auth' },
  { sourceServiceId: 'svc-candidate', targetServiceId: 'svc-hiring' },
  { sourceServiceId: 'svc-admin', targetServiceId: 'svc-auth' },
  { sourceServiceId: 'svc-admin', targetServiceId: 'svc-hiring' },
  { sourceServiceId: 'svc-auth', targetServiceId: 'svc-userdb' },
  { sourceServiceId: 'svc-hiring', targetServiceId: 'svc-userdb' },
  { sourceServiceId: 'svc-hiring', targetServiceId: 'svc-email' },
];

describe('Impact analysis pure BFS engine', () => {
  it('computes exact TalentHub blast radius without duplicates for User Database', () => {
    const result = analyzeDependencyImpact({
      services: talentHubServices,
      dependencies: talentHubDeps,
      targetServiceId: 'svc-userdb',
    });

    expect(result.targetService.name).toBe('User Database');
    expect(result.hasCycle).toBe(false);
    expect(result.directCount).toBe(2);
    expect(result.indirectCount).toBe(2);
    expect(result.totalAffectedCount).toBe(4);
    expect(result.directImpacts.map((i) => i.service.name)).toEqual(['Auth API', 'Hiring API']);
    expect(result.indirectImpacts.map((i) => i.service.name)).toEqual([
      'Admin Dashboard',
      'Candidate Portal',
    ]);
    // Target service and unaffected Email Service must be excluded.
    const names = result.affectedServices.map((i) => i.service.name);
    expect(names).not.toContain('User Database');
    expect(names).not.toContain('Email Service');
    expect(result.disclaimer).toBe(POTENTIAL_IMPACT_DISCLAIMER);

    const candidateImpact = result.indirectImpacts.find(
      (i) => i.service.name === 'Candidate Portal'
    );
    expect(candidateImpact.depth).toBe(2);
    // Deterministic ordering chooses Auth API before Hiring API on equal shortest length.
    expect(candidateImpact.dependencyPathNames).toEqual([
      'Candidate Portal',
      'Auth API',
      'User Database',
    ]);
  });

  it('handles isolated services, empty dependencies, and missing target service', () => {
    const isolated = analyzeDependencyImpact({
      services: [{ _id: 'solo', name: 'Solo API', type: 'backend', criticality: 'low' }],
      dependencies: [],
      targetServiceId: 'solo',
    });
    expect(isolated.directCount).toBe(0);
    expect(isolated.indirectCount).toBe(0);
    expect(isolated.totalAffectedCount).toBe(0);
    expect(isolated.hasCycle).toBe(false);

    expect(() =>
      analyzeDependencyImpact({
        services: [],
        dependencies: [],
        targetServiceId: 'missing',
      })
    ).toThrow(/not found/);
  });

  it('handles single direct dependent and does not traverse upstream dependencies', () => {
    const services = [
      { _id: 'a', name: 'Web App', type: 'frontend', criticality: 'high' },
      { _id: 'b', name: 'API', type: 'backend', criticality: 'high' },
      { _id: 'c', name: 'DB', type: 'database', criticality: 'critical' },
    ];
    const deps = [
      { sourceServiceId: 'a', targetServiceId: 'b' },
      { sourceServiceId: 'b', targetServiceId: 'c' },
    ];

    const changingWeb = analyzeDependencyImpact({
      services,
      dependencies: deps,
      targetServiceId: 'a',
    });
    expect(changingWeb.totalAffectedCount).toBe(0);

    const changingDb = analyzeDependencyImpact({
      services,
      dependencies: deps,
      targetServiceId: 'c',
    });
    expect(changingDb.directImpacts.map((i) => i.serviceId)).toEqual(['b']);
    expect(changingDb.indirectImpacts.map((i) => i.serviceId)).toEqual(['a']);
    expect(changingDb.indirectImpacts[0].depth).toBe(2);
    expect(changingDb.indirectImpacts[0].dependencyPath).toEqual(['a', 'b', 'c']);
  });

  it('always returns shortest path when shortcut and longer paths both exist', () => {
    const services = [
      { _id: 'a', name: 'A', type: 'backend', criticality: 'low' },
      { _id: 'b', name: 'B', type: 'backend', criticality: 'low' },
      { _id: 'c', name: 'C', type: 'backend', criticality: 'low' },
    ];
    const deps = [
      { sourceServiceId: 'c', targetServiceId: 'b' },
      { sourceServiceId: 'b', targetServiceId: 'a' },
      { sourceServiceId: 'c', targetServiceId: 'a' },
    ];

    const result = analyzeDependencyImpact({ services, dependencies: deps, targetServiceId: 'a' });
    expect(result.directCount).toBe(2);
    expect(result.indirectCount).toBe(0);
    const cImpact = result.affectedServices.find((i) => i.serviceId === 'c');
    expect(cImpact.depth).toBe(1);
    expect(cImpact.dependencyPath).toEqual(['c', 'a']);
  });

  it('terminates safely on circular dependencies and ignores unrelated disconnected components', () => {
    const services = [
      { _id: 'a', name: 'Auth API', type: 'backend', criticality: 'high' },
      { _id: 'b', name: 'User API', type: 'backend', criticality: 'high' },
      { _id: 'c', name: 'Portal', type: 'frontend', criticality: 'medium' },
      { _id: 'x', name: 'Metrics', type: 'infrastructure', criticality: 'low' },
      { _id: 'y', name: 'Logs', type: 'infrastructure', criticality: 'low' },
    ];
    const deps = [
      { sourceServiceId: 'a', targetServiceId: 'b' },
      { sourceServiceId: 'b', targetServiceId: 'a' },
      { sourceServiceId: 'c', targetServiceId: 'a' },
      { sourceServiceId: 'x', targetServiceId: 'y' },
    ];

    const result = analyzeDependencyImpact({ services, dependencies: deps, targetServiceId: 'b' });
    expect(result.hasCycle).toBe(true);
    expect(result.affectedServices.map((i) => i.serviceId)).toEqual(['a', 'c']);
    expect(result.directImpacts.map((i) => i.serviceId)).toEqual(['a']);
    expect(result.indirectImpacts.map((i) => i.serviceId)).toEqual(['c']);
  });

  it('produces deterministic ordering regardless of input edge order', () => {
    const run1 = analyzeDependencyImpact({
      services: talentHubServices,
      dependencies: talentHubDeps,
      targetServiceId: 'svc-userdb',
    });
    const run2 = analyzeDependencyImpact({
      services: [...talentHubServices].reverse(),
      dependencies: [...talentHubDeps].reverse(),
      targetServiceId: 'svc-userdb',
    });

    expect(run1.affectedServices).toEqual(run2.affectedServices);
  });
});

describe('Validation checklist generation and reconciliation', () => {
  it('generates mandatory pending service-type templates for target and all affected services', () => {
    const impact = analyzeDependencyImpact({
      services: [
        ...talentHubServices,
        { _id: 'svc-infra', name: 'Ingress Gateway', type: 'infrastructure', criticality: 'high' },
      ],
      dependencies: [
        ...talentHubDeps,
        { sourceServiceId: 'svc-infra', targetServiceId: 'svc-auth' },
      ],
      targetServiceId: 'svc-userdb',
    });

    const checks = buildGeneratedChecks({
      targetService: impact.targetService,
      affectedServices: impact.affectedServices,
    });

    // Target + Auth API + Hiring API + Admin Dashboard + Candidate Portal + Ingress Gateway = 6
    expect(checks).toHaveLength(6);
    expect(checks.every((c) => c.required === true)).toBe(true);
    expect(checks.every((c) => c.status === 'pending')).toBe(true);
    expect(checks.every((c) => c.source === 'generated')).toBe(true);
    expect(
      checks.some((c) => c.title.includes('Verify schema consistency and data integrity'))
    ).toBe(true);
    expect(
      checks.some((c) => c.title.includes('Verify endpoint behavior and response compatibility'))
    ).toBe(true);
    expect(
      checks.some((c) => c.title.includes('Verify affected user workflows and UI rendering'))
    ).toBe(true);
    expect(
      checks.some((c) => c.title.includes('Verify configuration and operational availability'))
    ).toBe(true);
  });

  it('is idempotent when graphRevision is unchanged and resets/prunes when revision changes', () => {
    const impact = analyzeDependencyImpact({
      services: talentHubServices,
      dependencies: talentHubDeps,
      targetServiceId: 'svc-userdb',
    });
    const generated = buildGeneratedChecks({
      targetService: impact.targetService,
      affectedServices: impact.affectedServices,
    });

    const verifiedExisting = generated.map((check) => ({
      ...check,
      status: 'passed',
      actualResult: 'Verified manually.',
      verifiedAt: new Date(),
    }));
    const customOutOfScope = {
      serviceId: 'svc-email',
      title: 'Unrelated manual check',
      expectedResult: 'OK',
      actualResult: 'Checked',
      required: false,
      source: 'manual',
      status: 'passed',
      verifiedAt: new Date(),
    };
    const allowedServiceIds = new Set([
      'svc-userdb',
      ...impact.affectedServices.map((i) => i.serviceId),
    ]);

    const sameRev = reconcileValidationChecks({
      existingChecks: verifiedExisting,
      generatedChecks: generated,
      allowedServiceIds,
      revisionChanged: false,
    });
    expect(sameRev.addedCount).toBe(0);
    expect(sameRev.removedCount).toBe(0);
    expect(sameRev.resetCount).toBe(0);
    expect(sameRev.checks.every((c) => c.status === 'passed')).toBe(true);

    const changedRev = reconcileValidationChecks({
      existingChecks: [...verifiedExisting, customOutOfScope],
      generatedChecks: generated,
      allowedServiceIds,
      revisionChanged: true,
    });
    expect(changedRev.removedCount).toBe(1);
    expect(changedRev.resetCount).toBe(5);
    expect(changedRev.checks).toHaveLength(5);
    expect(changedRev.checks.every((c) => c.status === 'pending' && c.actualResult === '')).toBe(
      true
    );
  });
});

describe('Release readiness pure calculation engine', () => {
  const baseCr = {
    status: 'in_review',
    targetServiceId: 't1',
    impactSnapshot: {
      analyzedAt: new Date(),
      graphRevision: 2,
      impactedServices: [
        { serviceId: 'a1', impactLevel: 'direct', depth: 1, dependencyPath: ['a1', 't1'] },
      ],
    },
    validationChecks: [],
  };

  it('rejects empty checklists, missing snapshots, and stale snapshots', () => {
    const empty = calculateReadiness({ changeRequest: baseCr, projectGraphRevision: 2 });
    expect(empty.percentage).toBe(0);
    expect(empty.readyForApproval).toBe(false);
    expect(empty.gates.hasRequiredChecks).toBe(false);

    const noSnap = calculateReadiness({
      changeRequest: { ...baseCr, status: 'draft', impactSnapshot: null },
      projectGraphRevision: 2,
    });
    expect(noSnap.impactAnalysisCompleted).toBe(false);
    expect(noSnap.readyForApproval).toBe(false);

    const stale = calculateReadiness({
      changeRequest: {
        ...baseCr,
        validationChecks: [
          { serviceId: 't1', required: true, status: 'passed' },
          { serviceId: 'a1', required: true, status: 'passed' },
        ],
      },
      projectGraphRevision: 3,
    });
    expect(stale.percentage).toBe(100);
    expect(stale.analysisStale).toBe(true);
    expect(stale.readyForApproval).toBe(false);
  });

  it('blocks approval when required checks are pending, failed, or service coverage is incomplete (even at 100%)', () => {
    const partial = calculateReadiness({
      changeRequest: {
        ...baseCr,
        validationChecks: [
          { serviceId: 't1', required: true, status: 'passed' },
          { serviceId: 'a1', required: true, status: 'pending' },
        ],
      },
      projectGraphRevision: 2,
    });
    expect(partial.percentage).toBe(50);
    expect(partial.pendingRequired).toBe(1);
    expect(partial.readyForApproval).toBe(false);

    const failed = calculateReadiness({
      changeRequest: {
        ...baseCr,
        validationChecks: [
          { serviceId: 't1', required: true, status: 'passed' },
          { serviceId: 'a1', required: true, status: 'failed' },
        ],
      },
      projectGraphRevision: 2,
    });
    expect(failed.failedRequired).toBe(1);
    expect(failed.readyForApproval).toBe(false);

    const incompleteCoverage = calculateReadiness({
      changeRequest: {
        ...baseCr,
        validationChecks: [{ serviceId: 't1', required: true, status: 'passed' }],
      },
      projectGraphRevision: 2,
    });
    expect(incompleteCoverage.percentage).toBe(100);
    expect(incompleteCoverage.readyForApproval).toBe(false);
    expect(incompleteCoverage.missingServiceCoverage).toEqual([
      { serviceId: 'a1', role: 'direct' },
    ]);

    const missingTarget = calculateReadiness({
      changeRequest: {
        ...baseCr,
        validationChecks: [{ serviceId: 'a1', required: true, status: 'passed' }],
      },
      projectGraphRevision: 2,
    });
    expect(missingTarget.percentage).toBe(100);
    expect(missingTarget.gates.targetServiceCovered).toBe(false);
    expect(missingTarget.readyForApproval).toBe(false);
  });

  it('ignores optional checks in percentage and approves when all 6 gates pass in_review', () => {
    const ready = calculateReadiness({
      changeRequest: {
        ...baseCr,
        validationChecks: [
          { serviceId: 't1', required: true, status: 'passed' },
          { serviceId: 'a1', required: true, status: 'passed' },
          { serviceId: 'a1', required: false, status: 'failed' },
        ],
      },
      projectGraphRevision: 2,
    });

    expect(ready.totalChecks).toBe(3);
    expect(ready.totalRequired).toBe(2);
    expect(ready.optionalChecks).toBe(1);
    expect(ready.percentage).toBe(100);
    expect(ready.readyForApproval).toBe(true);
    expect(ready.blockingReasons).toEqual([]);
  });
});
