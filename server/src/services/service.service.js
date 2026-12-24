import { transactional } from './transaction.js';
import { ChangeRequest, Dependency, Project, Service } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/regex.js';
import { ensureProjectExists } from './project.service.js';

function sanitizeService(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete obj.nameNormalized;
  return obj;
}

export async function listServicesByProject(projectId, filters = {}) {
  await ensureProjectExists(projectId);

  const query = { projectId };
  if (filters.type) {
    query.type = filters.type;
  }
  if (filters.criticality) {
    query.criticality = filters.criticality;
  }
  if (filters.search) {
    query.name = { $regex: escapeRegex(filters.search), $options: 'i' };
  }

  const services = await Service.find(query).sort({ name: 1 }).lean();
  return services.map(sanitizeService);
}

export async function getServiceById(serviceId) {
  const service = await Service.findById(serviceId).lean();
  if (!service) {
    throw new AppError(404, 'SERVICE_NOT_FOUND', 'Service not found.');
  }

  const [outgoingCount, incomingCount, targetChangeCount] = await Promise.all([
    Dependency.countDocuments({ projectId: service.projectId, sourceServiceId: serviceId }),
    Dependency.countDocuments({ projectId: service.projectId, targetServiceId: serviceId }),
    ChangeRequest.countDocuments({ targetServiceId: serviceId }),
  ]);

  return {
    ...sanitizeService(service),
    counts: {
      dependsOn: outgoingCount,
      dependents: incomingCount,
      changeRequests: targetChangeCount,
    },
  };
}

export const createService = transactional(async function createService(projectId, payload) {
  await ensureProjectExists(projectId);

  const service = await Service.create({
    projectId,
    name: payload.name,
    description: payload.description,
    type: payload.type,
    criticality: payload.criticality,
  });

  // Conservatively advance graphRevision whenever service topology changes.
  await Project.updateOne({ _id: projectId }, { $inc: { graphRevision: 1 } });

  return sanitizeService(service);
});

export const updateService = transactional(async function updateService(serviceId, updates) {
  const existing = await Service.findById(serviceId).lean();
  if (!existing) {
    throw new AppError(404, 'SERVICE_NOT_FOUND', 'Service not found.');
  }

  const allowedUpdates = {};
  if (updates.name !== undefined) allowedUpdates.name = updates.name;
  if (updates.description !== undefined) allowedUpdates.description = updates.description;
  if (updates.type !== undefined) allowedUpdates.type = updates.type;
  if (updates.criticality !== undefined) allowedUpdates.criticality = updates.criticality;

  const updated = await Service.findByIdAndUpdate(
    serviceId,
    { $set: allowedUpdates },
    { new: true, runValidators: true }
  ).lean();

  // Only name (display/routing label) and type (validation check template) affect analysis output.
  // Description, criticality, and no-op updates do not increment graphRevision.
  const topologyRelevantChanged =
    (updates.name !== undefined && updates.name !== existing.name) ||
    (updates.type !== undefined && updates.type !== existing.type);

  if (topologyRelevantChanged) {
    await Project.updateOne({ _id: existing.projectId }, { $inc: { graphRevision: 1 } });
  }

  return sanitizeService(updated);
});

export const deleteService = transactional(async function deleteService(serviceId) {
  const service = await Service.findById(serviceId).lean();
  if (!service) {
    throw new AppError(404, 'SERVICE_NOT_FOUND', 'Service not found.');
  }

  const dependencyCount = await Dependency.countDocuments({
    $or: [{ sourceServiceId: serviceId }, { targetServiceId: serviceId }],
  });
  const targetChangeCount = await ChangeRequest.countDocuments({ targetServiceId: serviceId });
  const snapshotRefCount = await ChangeRequest.countDocuments({
    'impactSnapshot.impactedServices.serviceId': serviceId,
  });
  const checkRefCount = await ChangeRequest.countDocuments({
    'validationChecks.serviceId': serviceId,
  });

  if (dependencyCount > 0 || targetChangeCount > 0 || snapshotRefCount > 0 || checkRefCount > 0) {
    const details = [];
    if (dependencyCount > 0) {
      details.push({
        field: 'dependencies',
        message: `${dependencyCount} dependency edge(s) reference this service.`,
      });
    }
    if (targetChangeCount > 0) {
      details.push({
        field: 'changeRequests',
        message: `${targetChangeCount} change request(s) target this service.`,
      });
    }
    if (snapshotRefCount > 0) {
      details.push({
        field: 'impactSnapshots',
        message: `${snapshotRefCount} impact snapshot(s) reference this service.`,
      });
    }
    if (checkRefCount > 0) {
      details.push({
        field: 'validationChecks',
        message: `${checkRefCount} validation check(s) reference this service.`,
      });
    }

    throw new AppError(
      409,
      'SERVICE_IN_USE',
      'Cannot delete service while it is referenced by dependencies, change requests, impact snapshots, or validation checks.',
      details
    );
  }

  await Service.deleteOne({ _id: serviceId });
  await Project.updateOne({ _id: service.projectId }, { $inc: { graphRevision: 1 } });

  return { deletedId: serviceId };
});
