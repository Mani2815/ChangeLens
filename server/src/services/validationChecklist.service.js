const SERVICE_TYPE_TEMPLATES = Object.freeze({
  frontend: {
    title: 'Verify affected user workflows and UI rendering',
    expectedResult:
      'All impacted screens render cleanly, form submissions succeed, and error states display properly.',
  },
  backend: {
    title: 'Verify endpoint behavior and response compatibility',
    expectedResult:
      'Affected API endpoints return expected status codes, payloads, and handle downstream errors safely.',
  },
  database: {
    title: 'Verify schema consistency and data integrity',
    expectedResult:
      'Schema updates apply cleanly, constraints and indexes remain valid, and existing data stays intact.',
  },
  external_service: {
    title: 'Verify request and response integration behavior',
    expectedResult:
      'Outbound payloads, authentication headers, retries, and response parsing work as expected.',
  },
  infrastructure: {
    title: 'Verify configuration and operational availability',
    expectedResult:
      'Environment configuration, health checks, routing, and service availability remain healthy.',
  },
});

function toIdString(value) {
  return value && typeof value === 'object' && value._id ? value._id.toString() : String(value);
}

export function buildGenerationKey(serviceId, serviceType) {
  return `generated:${toIdString(serviceId)}:${serviceType}`;
}

/**
 * Generates one mandatory manual validation check for the target service
 * and one for every potentially affected service using service-type templates.
 * Generated checks represent human-recorded verification, not automated tests.
 */
export function buildGeneratedChecks({ targetService, affectedServices = [] }) {
  const candidates = [{ service: targetService, role: 'target' }];
  const seenServiceIds = new Set([toIdString(targetService._id ?? targetService.id)]);

  for (const item of affectedServices) {
    const svc = item.service;
    const svcId = toIdString(svc._id ?? svc.id ?? item.serviceId);
    if (seenServiceIds.has(svcId)) {
      continue;
    }
    seenServiceIds.add(svcId);
    candidates.push({ service: svc, role: item.impactLevel });
  }

  return candidates.map(({ service, role }) => {
    const serviceId = toIdString(service._id ?? service.id);
    const template = SERVICE_TYPE_TEMPLATES[service.type] || SERVICE_TYPE_TEMPLATES.backend;
    const roleLabel =
      role === 'target' ? 'Target' : role === 'direct' ? 'Direct Dependent' : 'Indirect Dependent';

    return {
      serviceId,
      title: `${template.title} (${service.name})`,
      expectedResult: `[${roleLabel}] ${template.expectedResult}`,
      actualResult: '',
      required: true,
      status: 'pending',
      source: 'generated',
      generationKey: buildGenerationKey(serviceId, service.type),
      verifiedAt: null,
    };
  });
}

// A new embedded ID also retires stale check URLs held by other browser tabs.
export function resetEvidence(check) {
  return { ...check, _id: undefined, status: 'pending', actualResult: '', verifiedAt: null };
}

/**
 * Reconciles existing embedded validation checks with freshly generated mandatory checks.
 *
 * - Unchanged graphRevision: idempotent merge; adds only missing generated checks and
 *   preserves all existing verification results.
 * - Changed graphRevision: removes out-of-scope checks, resets remaining check outcomes
 *   to pending (requiring fresh verification), and inserts newly required generated checks.
 */
export function reconcileValidationChecks({
  existingChecks = [],
  generatedChecks = [],
  allowedServiceIds = new Set(),
  revisionChanged = false,
}) {
  const generatedByKey = new Map(generatedChecks.map((check) => [check.generationKey, check]));
  const keptChecks = [];
  const presentKeys = new Set();

  let addedCount = 0;
  let removedCount = 0;
  let resetCount = 0;

  for (const rawCheck of existingChecks) {
    const check = typeof rawCheck.toObject === 'function' ? rawCheck.toObject() : { ...rawCheck };
    const serviceIdStr = toIdString(check.serviceId);
    const isGenerated = check.source === 'generated' && Boolean(check.generationKey);

    if (!allowedServiceIds.has(serviceIdStr)) {
      removedCount += 1;
      continue;
    }

    if (isGenerated) {
      const template = generatedByKey.get(check.generationKey);
      if (!template) {
        // Generated template no longer matches (e.g., service type changed).
        removedCount += 1;
        continue;
      }

      presentKeys.add(check.generationKey);

      if (revisionChanged) {
        const wasVerified = check.status !== 'pending' || Boolean(check.actualResult);
        if (wasVerified) {
          resetCount += 1;
        }
        keptChecks.push({
          ...resetEvidence(check),
          title: template.title,
          expectedResult: template.expectedResult,
          required: true,
        });
      } else {
        keptChecks.push(check);
      }
      continue;
    }

    // Manual custom check within allowed impact scope.
    if (revisionChanged) {
      const wasVerified = check.status !== 'pending' || Boolean(check.actualResult);
      if (wasVerified) {
        resetCount += 1;
      }
      keptChecks.push(resetEvidence(check));
    } else {
      keptChecks.push(check);
    }
  }

  for (const genCheck of generatedChecks) {
    if (!presentKeys.has(genCheck.generationKey)) {
      keptChecks.push(genCheck);
      addedCount += 1;
    }
  }

  return {
    checks: keptChecks,
    addedCount,
    removedCount,
    resetCount,
  };
}
