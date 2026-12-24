import { apiClient } from './apiClient.js';

export async function listProjects(params = {}, signal) {
  const response = await apiClient.get('/projects', { params, signal });
  return response.data.data;
}

export async function getProject(projectId, signal) {
  const response = await apiClient.get(`/projects/${projectId}`, { signal });
  return response.data.data;
}

export async function createProject(payload) {
  const response = await apiClient.post('/projects', payload);
  return response.data.data;
}

export async function updateProject(projectId, payload) {
  const response = await apiClient.patch(`/projects/${projectId}`, payload);
  return response.data.data;
}

export async function deleteProject(projectId) {
  const response = await apiClient.delete(`/projects/${projectId}`);
  return response.data.data;
}
