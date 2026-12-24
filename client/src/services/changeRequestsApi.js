import { apiClient } from './apiClient.js';

export async function listChanges(projectId, params = {}, signal) {
  const response = await apiClient.get(`/projects/${projectId}/changes`, { params, signal });
  return response.data.data;
}

export async function getChange(changeId, signal) {
  const response = await apiClient.get(`/changes/${changeId}`, { signal });
  return response.data.data;
}

export async function createChange(projectId, payload) {
  const response = await apiClient.post(`/projects/${projectId}/changes`, payload);
  return response.data.data;
}

export async function updateChange(changeId, payload) {
  const response = await apiClient.patch(`/changes/${changeId}`, payload);
  return response.data.data;
}

export async function deleteChange(changeId) {
  const response = await apiClient.delete(`/changes/${changeId}`);
  return response.data.data;
}

export async function analyzeChange(changeId) {
  const response = await apiClient.post(`/changes/${changeId}/analyze`, {});
  return response.data.data;
}

export async function getReadiness(changeId, signal) {
  const response = await apiClient.get(`/changes/${changeId}/readiness`, { signal });
  return response.data.data;
}

export async function approveChange(changeId) {
  const response = await apiClient.post(`/changes/${changeId}/approve`, {});
  return response.data.data;
}

export async function listChecks(changeId, signal) {
  const response = await apiClient.get(`/changes/${changeId}/checks`, { signal });
  return response.data.data;
}

export async function createCheck(changeId, payload) {
  const response = await apiClient.post(`/changes/${changeId}/checks`, payload);
  return response.data.data;
}

export async function updateCheck(changeId, checkId, payload) {
  const response = await apiClient.patch(`/changes/${changeId}/checks/${checkId}`, payload);
  return response.data.data;
}

export async function deleteCheck(changeId, checkId) {
  const response = await apiClient.delete(`/changes/${changeId}/checks/${checkId}`);
  return response.data.data;
}
