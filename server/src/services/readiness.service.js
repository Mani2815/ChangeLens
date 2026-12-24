function toIdString(value) {
  return value && typeof value === 'object' && value._id ? value._id.toString() : String(value);
}

export function isAnalysisStale(change, revision) {
  const snapshot = change.impactSnapshot;
  return Boolean(
    snapshot && (snapshot.graphRevision !== revision || snapshot.changeType !== change.changeType)
  );
}

/**
 * Pure release readiness calculation engine.
 *
 * Readiness formula:
 *   percentage = totalRequired === 0 ? 0 : Math.round((passedRequired / totalRequired) * 100)
 *
 * Optional checks (required === false) are tracked for visibility but do not affect
 * mandatory readiness percentage or block approval.
 *
 * Approval requires ALL 6 gates plus eligible status ("in_review"):
 *   1. Impact analysis exists
 *   2. Impact snapshot matches current project.graphRevision (not stale)
 *   3. At least one required check exists
 *   4. Target service has at least one required check
 *   5. Every potentially affected service has at least one required check
 *   6. All required checks have status "passed" (0 pending, 0 failed)
 */
export function calculateReadiness({ changeRequest, projectGraphRevision }) {
  const checks = Array.isArray(changeRequest.validationChecks)
    ? changeRequest.validationChecks
    : [];
  const snapshot = changeRequest.impactSnapshot ?? null;
  const impactAnalysisExists = Boolean(snapshot && snapshot.analyzedAt);
  const analysisStale =
    impactAnalysisExists && isAnalysisStale(changeRequest, projectGraphRevision);

  const requiredChecks = checks.filter((check) => check.required !== false);
  const optionalChecks = checks.filter((check) => check.required === false);

  const totalChecks = checks.length;
  const totalRequired = requiredChecks.length;
  const passedRequired = requiredChecks.filter((check) => check.status === 'passed').length;
  const failedRequired = requiredChecks.filter((check) => check.status === 'failed').length;
  const pendingRequired = requiredChecks.filter((check) => check.status === 'pending').length;

  const percentage = totalRequired === 0 ? 0 : Math.round((passedRequired / totalRequired) * 100);

  const requiredCoveredServiceIds = new Set(
    requiredChecks.map((check) => toIdString(check.serviceId))
  );

  const targetServiceIdStr = toIdString(changeRequest.targetServiceId);
  const missingServiceCoverage = [];

  if (!requiredCoveredServiceIds.has(targetServiceIdStr)) {
    missingServiceCoverage.push({
      serviceId: targetServiceIdStr,
      role: 'target',
    });
  }

  const impactedServices =
    impactAnalysisExists && Array.isArray(snapshot.impactedServices)
      ? snapshot.impactedServices
      : [];

  const seenMissing = new Set(missingServiceCoverage.map((item) => item.serviceId));

  for (const impacted of impactedServices) {
    const svcId = toIdString(impacted.serviceId);
    if (!requiredCoveredServiceIds.has(svcId) && !seenMissing.has(svcId)) {
      seenMissing.add(svcId);
      missingServiceCoverage.push({
        serviceId: svcId,
        role: impacted.impactLevel,
      });
    }
  }

  const targetServiceCovered = requiredCoveredServiceIds.has(targetServiceIdStr);
  const affectedServiceCoverageComplete = missingServiceCoverage.every(
    (item) => item.role === 'target'
  );
  const hasRequiredChecks = totalRequired > 0;
  const allRequiredChecksPassed =
    hasRequiredChecks &&
    pendingRequired === 0 &&
    failedRequired === 0 &&
    passedRequired === totalRequired;

  const blockingReasons = [];

  if (changeRequest.status === 'approved') {
    blockingReasons.push('Change request is already approved.');
  } else if (changeRequest.status === 'draft') {
    blockingReasons.push('Change request is still in draft; run impact analysis first.');
  }

  if (!impactAnalysisExists) {
    blockingReasons.push('Impact analysis has not been completed.');
  } else if (snapshot.changeType !== changeRequest.changeType) {
    blockingReasons.push(
      'Analysis does not confirm the current change type. Run impact analysis again.'
    );
  } else if (analysisStale) {
    blockingReasons.push(
      `Impact analysis snapshot (revision ${snapshot.graphRevision}) is stale; current graph revision is ${projectGraphRevision}. Run impact analysis again.`
    );
  }

  if (!hasRequiredChecks) {
    blockingReasons.push('At least one required validation check is required.');
  }

  if (!targetServiceCovered) {
    blockingReasons.push('Target service is missing required validation check coverage.');
  }

  const missingAffectedCount = missingServiceCoverage.filter(
    (item) => item.role !== 'target'
  ).length;
  if (impactAnalysisExists && missingAffectedCount > 0) {
    blockingReasons.push(
      `${missingAffectedCount} potentially affected service(s) are missing required validation coverage.`
    );
  }

  if (failedRequired > 0) {
    blockingReasons.push(
      `${failedRequired} required validation check${failedRequired === 1 ? ' has' : 's have'} failed.`
    );
  }

  if (pendingRequired > 0) {
    blockingReasons.push(
      `${pendingRequired} required validation check${pendingRequired === 1 ? ' is' : 's are'} pending.`
    );
  }

  const gates = {
    impactAnalysisExists,
    analysisCurrent: impactAnalysisExists && !analysisStale,
    hasRequiredChecks,
    targetServiceCovered,
    affectedServiceCoverageComplete: impactAnalysisExists && affectedServiceCoverageComplete,
    allRequiredChecksPassed,
  };

  const readyForApproval =
    changeRequest.status === 'in_review' &&
    gates.impactAnalysisExists &&
    gates.analysisCurrent &&
    gates.hasRequiredChecks &&
    gates.targetServiceCovered &&
    gates.affectedServiceCoverageComplete &&
    gates.allRequiredChecksPassed;

  return {
    status: changeRequest.status,
    percentage,
    totalChecks,
    totalRequired,
    optionalChecks: optionalChecks.length,
    passedRequired,
    failedRequired,
    pendingRequired,
    impactAnalysisCompleted: impactAnalysisExists,
    snapshotGraphRevision: snapshot?.graphRevision ?? null,
    currentGraphRevision: projectGraphRevision,
    analysisStale,
    missingServiceCoverage,
    gates,
    readyForApproval,
    blockingReasons,
  };
}
