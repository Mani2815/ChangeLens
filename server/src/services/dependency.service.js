import { transactional } from './transaction.js';
import { Dependency, Project, Service } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { ensureProjectExists } from './project.service.js';

/**
 * Edge convention: A -> B means service A (sourceServiceId) depends on service B (targetServiceId).
 */
export async function listDependenciesByProject(projectId, filters = {}) {
  await ensureProjectExists(projectId);

  const query = { projectId };
  if (filters.type) {
    query.type = filters.type;
  }

  const dependencies = await Dependency.find(query)
    .populate('sourceServiceId', 'name type criticality')
    .populate('targetServiceId', 'name type criticality')
    .sort({ createdAt: 1 })
    .lean();

  return dependencies.map((dep) => ({
    _id: dep._id,
    projectId: dep.projectId,
    sourceServiceId: dep.sourceServiceId?._id ?? dep.sourceServiceId,
    targetServiceId: dep.targetServiceId?._id ?? dep.targetServiceId,
    sourceService: dep.sourceServiceId?.name ? dep.sourceServiceId : null,
    targetService: dep.targetServiceId?.name ? dep.targetServiceId : null,
    type: dep.type,
    description: dep.description,
    createdAt: dep.createdAt,
    updatedAt: dep.updatedAt,
  }));
}

export const createDependency = transactional(async function createDependency(projectId, payload) {
  await ensureProjectExists(projectId);

  const sourceService = await Service.findById(payload.sourceServiceId).lean();
  const targetService = await Service.findById(payload.targetServiceId).lean();

  if (!sourceService || !targetService) {
    throw new AppError(
      404,
      'SERVICE_NOT_FOUND',
      'Both source and target services must exist before creating a dependency.'
    );
  }

  if (
    sourceService.projectId.toString() !== projectId.toString() ||
    targetService.projectId.toString() !== projectId.toString()
  ) {
    throw new AppError(
      400,
      'CROSS_PROJECT_REFERENCE',
      'Both source and target services must belong to the specified project.'
    );
  }

  const dependency = await Dependency.create({
    projectId,
    sourceServiceId: payload.sourceServiceId,
    targetServiceId: payload.targetServiceId,
    type: payload.type,
    description: payload.description,
  });

  await Project.updateOne({ _id: projectId }, { $inc: { graphRevision: 1 } });

  return {
    _id: dependency._id,
    projectId: dependency.projectId,
    sourceServiceId: dependency.sourceServiceId,
    targetServiceId: dependency.targetServiceId,
    sourceService: {
      _id: sourceService._id,
      name: sourceService.name,
      type: sourceService.type,
      criticality: sourceService.criticality,
    },
    targetService: {
      _id: targetService._id,
      name: targetService.name,
      type: targetService.type,
      criticality: targetService.criticality,
    },
    type: dependency.type,
    description: dependency.description,
    createdAt: dependency.createdAt,
    updatedAt: dependency.updatedAt,
  };
});

export const deleteDependency = transactional(async function deleteDependency(dependencyId) {
  const deleted = await Dependency.findByIdAndDelete(dependencyId).lean();
  if (!deleted) {
    throw new AppError(404, 'DEPENDENCY_NOT_FOUND', 'Dependency not found.');
  }

  await Project.updateOne({ _id: deleted.projectId }, { $inc: { graphRevision: 1 } });

  return { deletedId: dependencyId, projectId: deleted.projectId };
});
