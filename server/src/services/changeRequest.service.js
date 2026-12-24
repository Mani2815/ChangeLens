import { Types } from 'mongoose';
import { transactional, guardProject } from './transaction.js';
import { ChangeRequest, Dependency, Project, Service } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/regex.js';
import { ensureProjectExists } from './project.service.js';
import { analyzeDependencyImpact, POTENTIAL_IMPACT_DISCLAIMER } from './impactAnalysis.service.js';
import {
  resetEvidence,
  buildGeneratedChecks,
  reconcileValidationChecks,
} from './validationChecklist.service.js';
import { calculateReadiness, isAnalysisStale } from './readiness.service.js';

function pushActivity(changeRequest, action, description) {
  changeRequest.activityHistory.push({ action, description });
}

function assertServiceBelongsToProject(service, projectId, fieldName = 'serviceId') {
  if (!service) {
    throw new AppError(404, 'SERVICE_NOT_FOUND', `Referenced service (${fieldName}) not found.`);
  }
  if (service.projectId.toString() !== projectId.toString()) {
    throw new AppError(
      400,
      'CROSS_PROJECT_REFERENCE',
      `Referenced service (${fieldName}) does not belong to this project.`
    );
  }
}

function assertNotApproved(changeRequest, actionDescription) {
  if (changeRequest.status === 'approved') {
    throw new AppError(
      409,
      'CHANGE_REQUEST_APPROVED',
      `Cannot ${actionDescription} an approved change request.`
    );
  }
}

export async function listChangesByProject(projectId, filters = {}) {
  const project = await ensureProjectExists(projectId);

  const query = { projectId };
  if (filters.status) {
    query.status = filters.status;
  }
  if (filters.changeType) {
    query.changeType = filters.changeType;
  }
  if (filters.priority) {
    query.priority = filters.priority;
  }
  if (filters.targetServiceId) {
    query.targetServiceId = filters.targetServiceId;
  }
  if (filters.search) {
    query.title = { $regex: escapeRegex(filters.search), $options: 'i' };
  }

  const changes = await ChangeRequest.find(query)
    .populate('targetServiceId', 'name type criticality')
    .sort({ createdAt: -1 })
    .lean();

  return changes.map((change) => ({
    ...change,
    analysisStale: isAnalysisStale(change, project.graphRevision),
  }));
}

export async function getChangeById(changeId) {
  const changeRequest = await ChangeRequest.findById(changeId)
    .populate('targetServiceId', 'name type criticality')
    .lean();

  if (!changeRequest) {
    throw new AppError(404, 'CHANGE_REQUEST_NOT_FOUND', 'Change request not found.');
  }

  const project = await Project.findById(changeRequest.projectId).select('graphRevision').lean();
  const analysisStale = isAnalysisStale(changeRequest, project?.graphRevision);

  return {
    ...changeRequest,
    analysisStale,
    currentGraphRevision: project?.graphRevision ?? null,
  };
}

export const createChange = transactional(async function createChange(projectId, payload) {
  await ensureProjectExists(projectId);

  const targetService = await Service.findById(payload.targetServiceId).lean();
  assertServiceBelongsToProject(targetService, projectId, 'targetServiceId');

  await guardProject(projectId);
  const changeRequest = await ChangeRequest.create({
    projectId,
    targetServiceId: payload.targetServiceId,
    title: payload.title,
    description: payload.description,
    changeType: payload.changeType,
    priority: payload.priority,
    status: 'draft',
    impactSnapshot: null,
    validationChecks: [],
    approvedAt: null,
    activityHistory: [
      {
        action: 'change_request_created',
        description: `Draft change request created targeting "${targetService.name}".`,
      },
    ],
  });

  return changeRequest.toObject();
});

export const updateChange = transactional(async function updateChange(changeId, updates) {
  const changeRequest = await ChangeRequest.findById(changeId);
  if (!changeRequest) {
    throw new AppError(404, 'CHANGE_REQUEST_NOT_FOUND', 'Change request not found.');
  }

  assertNotApproved(changeRequest, 'modify');

  const updatedFields = [];
  let invalidated = false;

  if (
    updates.targetServiceId !== undefined &&
    updates.targetServiceId !== changeRequest.targetServiceId.toString()
  ) {
    const newTarget = await Service.findById(updates.targetServiceId).lean();
    assertServiceBelongsToProject(newTarget, changeRequest.projectId, 'targetServiceId');

    await guardProject(changeRequest.projectId);
    changeRequest.targetServiceId = updates.targetServiceId;
    updatedFields.push('targetServiceId');

    if (
      changeRequest.impactSnapshot !== null ||
      changeRequest.validationChecks.length > 0 ||
      changeRequest.status !== 'draft'
    ) {
      changeRequest.impactSnapshot = null;
      changeRequest.validationChecks = [];
      changeRequest.status = 'draft';
      invalidated = true;
      pushActivity(
        changeRequest,
        'validation_checks_invalidated',
        `Target service changed to "${newTarget.name}"; prior impact snapshot and validation checks were cleared and status reset to draft.`
      );
    }
  }

  for (const field of ['title', 'description', 'changeType', 'priority']) {
    if (updates[field] !== undefined && updates[field] !== changeRequest[field]) {
      changeRequest[field] = updates[field];
      updatedFields.push(field);
    }
  }

  const scopeChanged = updatedFields.some((field) =>
    ['title', 'description', 'changeType'].includes(field)
  );
  if (
    scopeChanged &&
    !invalidated &&
    (changeRequest.impactSnapshot || changeRequest.validationChecks.length)
  ) {
    changeRequest.impactSnapshot = null;
    changeRequest.status = 'draft';
    changeRequest.validationChecks = changeRequest.validationChecks.map((check) =>
      resetEvidence(check.toObject())
    );
    invalidated = true;
    pushActivity(
      changeRequest,
      'validation_checks_invalidated',
      `Updated ${updatedFields.join(', ')}. Reanalysis and fresh verification required.`
    );
  }

  if (updatedFields.length > 0 && !invalidated) {
    pushActivity(
      changeRequest,
      'change_request_updated',
      `Updated fields: ${updatedFields.join(', ')}.`
    );
  }

  await changeRequest.save();
  return changeRequest.toObject();
});

export const deleteChange = transactional(async function deleteChange(changeId) {
  const changeRequest = await ChangeRequest.findById(changeId).lean();
  if (!changeRequest) {
    throw new AppError(404, 'CHANGE_REQUEST_NOT_FOUND', 'Change request not found.');
  }

  assertNotApproved(changeRequest, 'delete');

  if (changeRequest.status !== 'draft') {
    throw new AppError(409, 'INVALID_CHANGE_STATE', 'Only draft change requests can be deleted.');
  }

  await ChangeRequest.deleteOne({ _id: changeId });
  return { deletedId: changeId };
});

export const analyzeChange = transactional(async function analyzeChange(changeId) {
  const changeRequest = await ChangeRequest.findById(changeId);
  if (!changeRequest) {
    throw new AppError(404, 'CHANGE_REQUEST_NOT_FOUND', 'Change request not found.');
  }

  assertNotApproved(changeRequest, 're-analyze');

  const project = await Project.findById(changeRequest.projectId).lean();
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Associated project not found.');
  }

  const services = await Service.find({ projectId: project._id })
    .select('name type criticality')
    .lean();
  const dependencies = await Dependency.find({ projectId: project._id })
    .select('sourceServiceId targetServiceId')
    .lean();

  await guardProject(project._id);
  const analysis = analyzeDependencyImpact({
    services,
    dependencies,
    targetServiceId: changeRequest.targetServiceId,
  });

  const previousSnapshot = changeRequest.impactSnapshot;
  const isFirstAnalysis = !previousSnapshot || !previousSnapshot.analyzedAt;
  const stale = isAnalysisStale(changeRequest, project.graphRevision);

  const generatedChecks = buildGeneratedChecks({
    targetService: analysis.targetService,
    affectedServices: analysis.affectedServices,
  });

  const allowedServiceIds = new Set([
    analysis.targetService._id,
    ...analysis.affectedServices.map((item) => item.serviceId),
  ]);

  const reconciliation = reconcileValidationChecks({
    existingChecks: changeRequest.validationChecks,
    generatedChecks,
    allowedServiceIds,
    revisionChanged: isFirstAnalysis || stale,
  });

  const analyzedAt = new Date();
  const previousStatus = changeRequest.status;

  changeRequest.impactSnapshot = {
    changeType: changeRequest.changeType,
    analyzedAt,
    graphRevision: project.graphRevision,
    hasCycle: analysis.hasCycle,
    impactedServices: analysis.affectedServices.map((item) => ({
      serviceId: item.serviceId,
      impactLevel: item.impactLevel,
      depth: item.depth,
      dependencyPath: item.dependencyPath,
    })),
  };
  changeRequest.validationChecks = reconciliation.checks;
  changeRequest.status = 'in_review';

  pushActivity(
    changeRequest,
    'impact_analysis_completed',
    `Impact analysis completed at graph revision ${project.graphRevision}: ${analysis.directCount} direct, ${analysis.indirectCount} indirect dependent(s).`
  );

  if (stale && (reconciliation.removedCount > 0 || reconciliation.resetCount > 0)) {
    pushActivity(
      changeRequest,
      'validation_checks_invalidated',
      `Analysis was stale at revision ${project.graphRevision}: reset ${reconciliation.resetCount} check(s) to pending and removed ${reconciliation.removedCount} out-of-scope check(s).`
    );
  }

  if (reconciliation.addedCount > 0) {
    pushActivity(
      changeRequest,
      'validation_checks_generated',
      `Generated ${reconciliation.addedCount} mandatory manual validation check(s).`
    );
  }

  if (previousStatus === 'draft') {
    pushActivity(
      changeRequest,
      'status_changed',
      'Status changed from draft to in_review after impact analysis.'
    );
  }

  await changeRequest.save();

  return {
    changeId: changeRequest._id,
    status: changeRequest.status,
    analyzedAt,
    graphRevision: project.graphRevision,
    analysisStale: false,
    hasCycle: analysis.hasCycle,
    targetService: analysis.targetService,
    directCount: analysis.directCount,
    indirectCount: analysis.indirectCount,
    totalAffectedCount: analysis.totalAffectedCount,
    directImpacts: analysis.directImpacts,
    indirectImpacts: analysis.indirectImpacts,
    affectedServices: analysis.affectedServices,
    validationSummary: {
      totalChecks: changeRequest.validationChecks.length,
      requiredChecks: changeRequest.validationChecks.filter((c) => c.required !== false).length,
      addedCount: reconciliation.addedCount,
      removedCount: reconciliation.removedCount,
      resetCount: reconciliation.resetCount,
    },
    disclaimer: POTENTIAL_IMPACT_DISCLAIMER,
  };
});

export async function getChangeReadiness(changeId) {
  const changeRequest = await ChangeRequest.findById(changeId).lean();
  if (!changeRequest) {
    throw new AppError(404, 'CHANGE_REQUEST_NOT_FOUND', 'Change request not found.');
  }

  const project = await Project.findById(changeRequest.projectId).select('graphRevision').lean();
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Associated project not found.');
  }

  return calculateReadiness({
    changeRequest,
    projectGraphRevision: project.graphRevision,
  });
}

export const approveChange = transactional(async function approveChange(changeId) {
  const changeRequest = await ChangeRequest.findById(changeId);
  if (!changeRequest) {
    throw new AppError(404, 'CHANGE_REQUEST_NOT_FOUND', 'Change request not found.');
  }

  if (changeRequest.status === 'approved') {
    throw new AppError(409, 'CHANGE_REQUEST_APPROVED', 'Change request is already approved.');
  }

  const project = await Project.findById(changeRequest.projectId).select('graphRevision').lean();
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Associated project not found.');
  }

  const readiness = calculateReadiness({
    changeRequest,
    projectGraphRevision: project.graphRevision,
  });

  if (!readiness.readyForApproval) {
    throw new AppError(
      409,
      'APPROVAL_BLOCKED',
      'Change request is not ready for approval.',
      readiness.blockingReasons.map((reason) => ({ field: 'readiness', message: reason }))
    );
  }

  await guardProject(project._id);
  changeRequest.status = 'approved';
  changeRequest.approvedAt = new Date();
  pushActivity(
    changeRequest,
    'change_request_approved',
    `Change request approved at graph revision ${project.graphRevision} with ${readiness.passedRequired}/${readiness.totalRequired} required checks passed.`
  );
  await changeRequest.save();

  return {
    changeRequest: changeRequest.toObject(),
    readiness: {
      ...readiness,
      status: 'approved',
      readyForApproval: false,
    },
    note: 'Approval reflects completed manual validation checks, not automated deployment to production.',
  };
});

export async function listValidationChecks(changeId) {
  const changeRequest = await ChangeRequest.findById(changeId).select('validationChecks').lean();

  if (!changeRequest) {
    throw new AppError(404, 'CHANGE_REQUEST_NOT_FOUND', 'Change request not found.');
  }

  return changeRequest.validationChecks;
}

export const addValidationCheck = transactional(
  async function addValidationCheck(changeId, payload) {
    const changeRequest = await ChangeRequest.findById(changeId);
    if (!changeRequest) {
      throw new AppError(404, 'CHANGE_REQUEST_NOT_FOUND', 'Change request not found.');
    }

    assertNotApproved(changeRequest, 'add validation checks to');

    const service = await Service.findById(payload.serviceId).lean();
    assertServiceBelongsToProject(service, changeRequest.projectId, 'serviceId');

    const targetIdStr = changeRequest.targetServiceId.toString();
    const checkServiceIdStr = payload.serviceId.toString();

    if (!changeRequest.impactSnapshot) {
      if (checkServiceIdStr !== targetIdStr) {
        throw new AppError(
          400,
          'CHECK_SERVICE_NOT_ALLOWED',
          'Before impact analysis is completed, validation checks can only be added for the target service.'
        );
      }
    } else {
      const allowedIds = new Set([
        targetIdStr,
        ...changeRequest.impactSnapshot.impactedServices.map((item) => item.serviceId.toString()),
      ]);
      if (!allowedIds.has(checkServiceIdStr)) {
        throw new AppError(
          400,
          'CHECK_SERVICE_NOT_ALLOWED',
          'Validation check service must be the target service or an impacted service from the snapshot.'
        );
      }
    }

    changeRequest.validationChecks.push({
      serviceId: payload.serviceId,
      title: payload.title,
      expectedResult: payload.expectedResult,
      actualResult: payload.actualResult,
      required: payload.required ?? true,
      source: 'manual',
      generationKey: null,
      status: 'pending',
    });

    const createdCheck = changeRequest.validationChecks.at(-1);

    pushActivity(
      changeRequest,
      'validation_check_added',
      `Manual validation check added for "${service.name}": ${createdCheck.title}.`
    );

    await changeRequest.save();
    return createdCheck.toObject();
  }
);

export const updateValidationCheck = transactional(
  async function updateValidationCheck(changeId, checkId, updates) {
    const changeRequest = await ChangeRequest.findById(changeId);
    if (!changeRequest) {
      throw new AppError(404, 'CHANGE_REQUEST_NOT_FOUND', 'Change request not found.');
    }

    assertNotApproved(changeRequest, 'update validation checks on');

    const check = changeRequest.validationChecks.id(checkId);
    if (!check) {
      throw new AppError(404, 'VALIDATION_CHECK_NOT_FOUND', 'Validation check not found.');
    }

    if (check.source === 'generated') {
      if (updates.required === false) {
        throw new AppError(
          409,
          'GENERATED_CHECK_PROTECTED',
          'Server-generated mandatory validation checks cannot be marked optional.'
        );
      }
      if (updates.title !== undefined && updates.title !== check.title) {
        throw new AppError(
          409,
          'GENERATED_CHECK_PROTECTED',
          'Server-generated validation check titles cannot be modified.'
        );
      }
      if (updates.expectedResult !== undefined && updates.expectedResult !== check.expectedResult) {
        throw new AppError(
          409,
          'GENERATED_CHECK_PROTECTED',
          'Server-generated validation check expected outcomes cannot be modified.'
        );
      }
    } else {
      if (
        ['title', 'expectedResult'].some(
          (key) => updates[key] !== undefined && updates[key] !== check[key]
        )
      ) {
        check.set({
          _id: new Types.ObjectId(),
          status: 'pending',
          actualResult: '',
          verifiedAt: null,
        });
      }
      if (updates.title !== undefined) check.title = updates.title;
      if (updates.expectedResult !== undefined) check.expectedResult = updates.expectedResult;
      if (updates.required !== undefined) check.required = updates.required;
    }

    if (updates.actualResult !== undefined) check.actualResult = updates.actualResult;
    if (updates.status !== undefined) check.status = updates.status;

    pushActivity(
      changeRequest,
      'validation_check_updated',
      `Validation check "${check.title}" updated (status: ${check.status}).`
    );

    await changeRequest.save();
    return check.toObject();
  }
);

export const deleteValidationCheck = transactional(
  async function deleteValidationCheck(changeId, checkId) {
    const changeRequest = await ChangeRequest.findById(changeId);
    if (!changeRequest) {
      throw new AppError(404, 'CHANGE_REQUEST_NOT_FOUND', 'Change request not found.');
    }

    assertNotApproved(changeRequest, 'delete validation checks from');

    const check = changeRequest.validationChecks.id(checkId);
    if (!check) {
      throw new AppError(404, 'VALIDATION_CHECK_NOT_FOUND', 'Validation check not found.');
    }

    if (check.source === 'generated') {
      throw new AppError(
        409,
        'GENERATED_CHECK_PROTECTED',
        'Server-generated mandatory validation checks cannot be deleted.'
      );
    }

    const deletedTitle = check.title;
    check.deleteOne();

    pushActivity(
      changeRequest,
      'validation_check_deleted',
      `Validation check removed: ${deletedTitle}.`
    );

    await changeRequest.save();
    return { deletedId: checkId };
  }
);
