import { HttpErrorResponse } from '@angular/common/http';
import { ProblemDetail } from './models';

/** A normalised error the UI can display without knowing about HTTP details. */
export interface ApiError {
  status: number;
  title: string;
  message: string;
  fieldErrors: Record<string, string>;
}

const UNREACHABLE: Omit<ApiError, 'status'> = {
  title: 'Backend unreachable',
  message: 'Cannot reach the CodeCraft API on localhost:8080. Is the Spring Boot app running?',
  fieldErrors: {},
};

export function toApiError(err: unknown): ApiError {
  if (!(err instanceof HttpErrorResponse)) {
    return { status: -1, title: 'Unexpected error', message: String(err), fieldErrors: {} };
  }
  const body = isProblem(err.error) ? err.error : null;
  if (!body && (err.status === 0 || err.status >= 500)) {
    // status 0 = network failure; 5xx without a problem body = dev proxy could not reach the API
    return { status: err.status, ...UNREACHABLE };
  }
  return {
    status: err.status,
    title: body?.title ?? (err.statusText || 'Request failed'),
    message: body?.detail ?? err.message,
    fieldErrors: body?.errors ?? {},
  };
}

function isProblem(value: unknown): value is ProblemDetail {
  return typeof value === 'object' && value !== null && 'title' in value && 'status' in value;
}
