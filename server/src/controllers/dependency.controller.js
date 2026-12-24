import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as dependencyService from '../services/dependency.service.js';

export const listProjectDependencies = asyncHandler(async (req, res) => {
  const dependencies = await dependencyService.listDependenciesByProject(
    req.params.projectId,
    req.query
  );
  return sendSuccess(res, dependencies);
});

export const createDependency = asyncHandler(async (req, res) => {
  const dependency = await dependencyService.createDependency(req.params.projectId, req.body);
  return sendSuccess(res, dependency, 201);
});

export const deleteDependency = asyncHandler(async (req, res) => {
  const result = await dependencyService.deleteDependency(req.params.dependencyId);
  return sendSuccess(res, result);
});
