import mongoose from 'mongoose';
import { ChangeRequest, Dependency, Service } from '../models/index.js';
import {
  CHANGE_PRIORITIES,
  CHANGE_STATUSES,
  VALIDATION_CHECK_STATUSES,
} from '../utils/constants.js';
import { ensureProjectExists } from './project.service.js';
import { calculateReadiness, isAnalysisStale } from './readiness.service.js';

function createZeroedCounts(keys) {
  return Object.fromEntries(keys.map((key) => [key, 0]));
}

export async function getProjectDashboard(projectId) {
  const project = await ensureProjectExists(projectId);
  const projectObjectId = new mongoose.Types.ObjectId(projectId);

  const [totalServices, totalDependencies, changeRequests, recentActivity] = await Promise.all([
    Service.countDocuments({ projectId: projectObjectId }),
    Dependency.countDocuments({ projectId: projectObjectId }),
    ChangeRequest.find({ projectId: projectObjectId })
      .select('status priority changeType targetServiceId impactSnapshot validationChecks')
      .lean(),
    ChangeRequest.aggregate([
      { $match: { projectId: projectObjectId } },
      { $unwind: '$activityHistory' },
      { $sort: { 'activityHistory.timestamp': -1 } },
      { $limit: 15 },
      {
        $project: {
          _id: 0,
          changeId: '$_id',
          changeTitle: '$title',
          action: '$activityHistory.action',
          description: '$activityHistory.description',
          timestamp: '$activityHistory.timestamp',
        },
      },
    ]),
  ]);

  const changesByStatus = createZeroedCounts(CHANGE_STATUSES);
  const changesByPriority = createZeroedCounts(CHANGE_PRIORITIES);
  const validationChecksByStatus = createZeroedCounts(VALIDATION_CHECK_STATUSES);

  let analyzedChanges = 0;
  let staleAnalyses = 0;
  let directImpactsTotal = 0;
  let indirectImpactsTotal = 0;
  const uniqueImpactedServiceIds = new Set();

  let totalChecks = 0;
  let totalRequired = 0;
  let passedRequired = 0;
  let failedRequired = 0;
  let pendingRequired = 0;

  let readyForApprovalCount = 0;
  let blockedCount = 0;
  let awaitingAnalysisCount = 0;

  for (const cr of changeRequests) {
    if (cr.status in changesByStatus) {
      changesByStatus[cr.status] += 1;
    }
    if (cr.priority in changesByPriority) {
      changesByPriority[cr.priority] += 1;
    }

    for (const check of cr.validationChecks || []) {
      totalChecks += 1;
      if (check.status in validationChecksByStatus) {
        validationChecksByStatus[check.status] += 1;
      }
      if (check.required !== false) {
        totalRequired += 1;
        if (check.status === 'passed') passedRequired += 1;
        else if (check.status === 'failed') failedRequired += 1;
        else pendingRequired += 1;
      }
    }

    if (cr.impactSnapshot && cr.impactSnapshot.analyzedAt) {
      analyzedChanges += 1;
      if (isAnalysisStale(cr, project.graphRevision) && cr.status !== 'approved') {
        staleAnalyses += 1;
      }

      if (cr.status !== 'approved') {
        for (const item of cr.impactSnapshot.impactedServices || []) {
          if (item.impactLevel === 'direct') directImpactsTotal += 1;
          else if (item.impactLevel === 'indirect') indirectImpactsTotal += 1;
          uniqueImpactedServiceIds.add(item.serviceId.toString());
        }
      }
    }

    if (cr.status !== 'approved') {
      const readiness = calculateReadiness({
        changeRequest: cr,
        projectGraphRevision: project.graphRevision,
      });

      if (!readiness.impactAnalysisCompleted) {
        awaitingAnalysisCount += 1;
      } else if (readiness.readyForApproval) {
        readyForApprovalCount += 1;
      } else {
        blockedCount += 1;
      }
    }
  }

  return {
    project: {
      _id: project._id,
      name: project.name,
      status: project.status,
      graphRevision: project.graphRevision,
    },
    totals: {
      services: totalServices,
      dependencies: totalDependencies,
      changeRequests: changeRequests.length,
    },
    changesByStatus,
    changesByPriority,
    validationChecksByStatus,
    impactSummary: {
      analyzedChanges,
      staleAnalyses,
      directImpactsTotal,
      indirectImpactsTotal,
      uniqueImpactedServices: uniqueImpactedServiceIds.size,
    },
    validationProgress: {
      totalChecks,
      totalRequired,
      passedRequired,
      failedRequired,
      pendingRequired,
      percentage: totalRequired === 0 ? 0 : Math.round((passedRequired / totalRequired) * 100),
    },
    readinessCounts: {
      readyForApproval: readyForApprovalCount,
      blocked: blockedCount,
      awaitingAnalysis: awaitingAnalysisCount,
    },
    recentActivity,
  };
}
