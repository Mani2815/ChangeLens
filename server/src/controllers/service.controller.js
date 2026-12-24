import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as serviceCatalogService from '../services/service.service.js';

export const listProjectServices = asyncHandler(async (req, res) => {
  const services = await serviceCatalogService.listServicesByProject(
    req.params.projectId,
    req.query
  );
  return sendSuccess(res, services);
});

export const getService = asyncHandler(async (req, res) => {
  const service = await serviceCatalogService.getServiceById(req.params.serviceId);
  return sendSuccess(res, service);
});

export const createService = asyncHandler(async (req, res) => {
  const service = await serviceCatalogService.createService(req.params.projectId, req.body);
  return sendSuccess(res, service, 201);
});

export const updateService = asyncHandler(async (req, res) => {
  const service = await serviceCatalogService.updateService(req.params.serviceId, req.body);
  return sendSuccess(res, service);
});

export const deleteService = asyncHandler(async (req, res) => {
  const result = await serviceCatalogService.deleteService(req.params.serviceId);
  return sendSuccess(res, result);
});
