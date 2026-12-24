import { transactional } from './transaction.js';
import { ChangeRequest, Dependency, Project, Service } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/regex.js';

function sanitizeProject(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete obj.nameNormalized;
  return obj;
}

export async function listProjects(filters = {}) {
  const query = {};
  if (filters.status) {
    query.status = filters.status;
  }
  if (filters.search) {
    query.name = { $regex: escapeRegex(filters.search), $options: 'i' };
  }

  const projects = await Project.find(query).sort({ updatedAt: -1 }).lean();

  return projects.map(sanitizeProject);
}

export async function getProjectById(projectId) {
  const project = await Project.findById(projectId).lean();
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
  }

  const [serviceCount, dependencyCount, changeRequestCount] = await Promise.all([
    Service.countDocuments({ projectId }),
    Dependency.countDocuments({ projectId }),
    ChangeRequest.countDocuments({ projectId }),
  ]);

  return {
    ...sanitizeProject(project),
    counts: {
      services: serviceCount,
      dependencies: dependencyCount,
      changeRequests: changeRequestCount,
    },
  };
}

export async function ensureProjectExists(projectId) {
  const project = await Project.findById(projectId).lean();
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
  }
  return project;
}

export async function createProject(payload) {
  const project = await Project.create({
    name: payload.name,
    description: payload.description,
    status: payload.status,
  });

  return sanitizeProject(project);
}

export async function updateProject(projectId, updates) {
  const allowedUpdates = {};
  if (updates.name !== undefined) allowedUpdates.name = updates.name;
  if (updates.description !== undefined) allowedUpdates.description = updates.description;
  if (updates.status !== undefined) allowedUpdates.status = updates.status;

  const project = await Project.findByIdAndUpdate(
    projectId,
    { $set: allowedUpdates },
    { new: true, runValidators: true }
  ).lean();

  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
  }

  return sanitizeProject(project);
}

export const deleteProject = transactional(async function deleteProject(projectId) {
  const project = await Project.findById(projectId).lean();
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
  }

  const serviceCount = await Service.countDocuments({ projectId });
  const dependencyCount = await Dependency.countDocuments({ projectId });
  const changeRequestCount = await ChangeRequest.countDocuments({ projectId });

  if (serviceCount > 0 || dependencyCount > 0 || changeRequestCount > 0) {
    throw new AppError(
      409,
      'PROJECT_IN_USE',
      'Cannot delete project while it contains services, dependencies, or change requests.',
      [
        { field: 'services', message: `${serviceCount} service(s) reference this project.` },
        {
          field: 'dependencies',
          message: `${dependencyCount} dependency record(s) reference this project.`,
        },
        {
          field: 'changeRequests',
          message: `${changeRequestCount} change request(s) reference this project.`,
        },
      ]
    );
  }

  await Project.deleteOne({ _id: projectId });
  return { deletedId: projectId };
});
