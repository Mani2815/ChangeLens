import { apiClient } from './apiClient.js';

export async function listDependencies(projectId, params = {}, signal) {
  const response = await apiClient.get(`/projects/${projectId}/dependencies`, { params, signal });
  return response.data.data;
}

export async function createDependency(projectId, payload) {
  const response = await apiClient.post(`/projects/${projectId}/dependencies`, payload);
  return response.data.data;
}

export async function deleteDependency(dependencyId) {
  const response = await apiClient.delete(`/dependencies/${dependencyId}`);
  return response.data.data;
}
