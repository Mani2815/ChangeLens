import { apiClient } from './apiClient.js';

export async function getProjectDashboard(projectId, signal) {
  const response = await apiClient.get(`/projects/${projectId}/dashboard`, { signal });
  return response.data.data;
}
