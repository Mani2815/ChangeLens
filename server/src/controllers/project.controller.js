import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as projectService from '../services/project.service.js';
import * as dashboardService from '../services/dashboard.service.js';

export const listProjects = asyncHandler(async (req, res) => {
  const projects = await projectService.listProjects(req.query);
  return sendSuccess(res, projects);
});

export const getProject = asyncHandler(async (req, res) => {
  const project = await projectService.getProjectById(req.params.projectId);
  return sendSuccess(res, project);
});

export const createProject = asyncHandler(async (req, res) => {
  const project = await projectService.createProject(req.body);
  return sendSuccess(res, project, 201);
});

export const updateProject = asyncHandler(async (req, res) => {
  const project = await projectService.updateProject(req.params.projectId, req.body);
  return sendSuccess(res, project);
});

export const deleteProject = asyncHandler(async (req, res) => {
  const result = await projectService.deleteProject(req.params.projectId);
  return sendSuccess(res, result);
});

export const getProjectDashboard = asyncHandler(async (req, res) => {
  const dashboard = await dashboardService.getProjectDashboard(req.params.projectId);
  return sendSuccess(res, dashboard);
});
