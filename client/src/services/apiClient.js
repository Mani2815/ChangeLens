import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api').replace(
  /\/+$/,
  ''
);

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function extractApiErrorMessage(error) {
  const apiError = error?.response?.data?.error;
  if (apiError?.details?.length) {
    const detailText = apiError.details
      .map((item) => item.message)
      .filter(Boolean)
      .join(' ');
    if (detailText) {
      return `${apiError.message} ${detailText}`;
    }
  }
  if (apiError?.message) {
    return apiError.message;
  }
  if (error?.code === 'ECONNABORTED') {
    return 'The backend request timed out.';
  }
  if (error?.request && !error?.response) {
    return 'Unable to reach the backend API. Confirm the server is running on the configured URL.';
  }
  return error?.message || 'An unexpected error occurred.';
}

export function extractApiFieldErrors(error) {
  const details = error?.response?.data?.error?.details;
  if (!Array.isArray(details)) return {};
  const map = {};
  for (const item of details) {
    if (item?.field && item?.message && !map[item.field]) {
      map[item.field] = item.message;
    }
  }
  return map;
}

export function isAbortError(error) {
  return (
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError' ||
    error?.code === 'ERR_CANCELED'
  );
}
