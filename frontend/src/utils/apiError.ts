import type { AxiosError } from 'axios';
import type { ApiError } from '../types/api';

export function getApiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const axiosErr = error as AxiosError<Partial<ApiError>>;
  const data = axiosErr?.response?.data;

  if (data?.details && Array.isArray(data.details) && data.details.length > 0) {
    return data.details.join(' • ');
  }

  if (data?.message) {
    return data.message;
  }

  if (axiosErr?.response?.status === 403) {
    return 'You do not have permission to perform this action.';
  }

  if (axiosErr?.response?.status === 404) {
    return 'Requested resource was not found.';
  }

  if (axiosErr?.message) {
    return axiosErr.message;
  }

  return fallback;
}
