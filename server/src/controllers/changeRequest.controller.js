import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as changeRequestService from '../services/changeRequest.service.js';

export const listProjectChanges = asyncHandler(async (req, res) => {
  const changes = await changeRequestService.listChangesByProject(req.params.projectId, req.query);
  return sendSuccess(res, changes);
});

export const getChange = asyncHandler(async (req, res) => {
  const change = await changeRequestService.getChangeById(req.params.changeId);
  return sendSuccess(res, change);
});

export const createChange = asyncHandler(async (req, res) => {
  const change = await changeRequestService.createChange(req.params.projectId, req.body);
  return sendSuccess(res, change, 201);
});

export const updateChange = asyncHandler(async (req, res) => {
  const change = await changeRequestService.updateChange(req.params.changeId, req.body);
  return sendSuccess(res, change);
});

export const deleteChange = asyncHandler(async (req, res) => {
  const result = await changeRequestService.deleteChange(req.params.changeId);
  return sendSuccess(res, result);
});

export const analyzeChange = asyncHandler(async (req, res) => {
  const result = await changeRequestService.analyzeChange(req.params.changeId);
  return sendSuccess(res, result);
});

export const getReadiness = asyncHandler(async (req, res) => {
  const readiness = await changeRequestService.getChangeReadiness(req.params.changeId);
  return sendSuccess(res, readiness);
});

export const approveChange = asyncHandler(async (req, res) => {
  const result = await changeRequestService.approveChange(req.params.changeId);
  return sendSuccess(res, result);
});

export const listChecks = asyncHandler(async (req, res) => {
  const checks = await changeRequestService.listValidationChecks(req.params.changeId);
  return sendSuccess(res, checks);
});

export const createCheck = asyncHandler(async (req, res) => {
  const check = await changeRequestService.addValidationCheck(req.params.changeId, req.body);
  return sendSuccess(res, check, 201);
});

export const updateCheck = asyncHandler(async (req, res) => {
  const check = await changeRequestService.updateValidationCheck(
    req.params.changeId,
    req.params.checkId,
    req.body
  );
  return sendSuccess(res, check);
});

export const deleteCheck = asyncHandler(async (req, res) => {
  const result = await changeRequestService.deleteValidationCheck(
    req.params.changeId,
    req.params.checkId
  );
  return sendSuccess(res, result);
});
