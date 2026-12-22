import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(
  /\/+$/,
  ''
);

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 8000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function extractApiErrorMessage(error) {
  if (error?.response?.data?.error?.message) {
    return error.response.data.error.message;
  }
  if (error?.code === 'ECONNABORTED') {
    return 'The backend request timed out.';
  }
  if (error?.request && !error?.response) {
    return 'Unable to reach the backend API. Confirm the server is running on the configured URL.';
  }
  return error?.message || 'An unexpected error occurred.';
}
