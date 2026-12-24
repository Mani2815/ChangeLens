import { apiClient } from './apiClient.js';

export async function listServices(projectId, params = {}, signal) {
  const response = await apiClient.get(`/projects/${projectId}/services`, { params, signal });
  return response.data.data;
}

export async function getService(serviceId, signal) {
  const response = await apiClient.get(`/services/${serviceId}`, { signal });
  return response.data.data;
}

export async function createService(projectId, payload) {
  const response = await apiClient.post(`/projects/${projectId}/services`, payload);
  return response.data.data;
}

export async function updateService(serviceId, payload) {
  const response = await apiClient.patch(`/services/${serviceId}`, payload);
  return response.data.data;
}

export async function deleteService(serviceId) {
  const response = await apiClient.delete(`/services/${serviceId}`);
  return response.data.data;
}
