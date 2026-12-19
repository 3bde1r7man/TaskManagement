import { HttpErrorResponse } from '@angular/common/http';
import { ServiceResult } from './models';

export const API = '/api';

/**
 * The API is inconsistent about response shapes: most GET endpoints return the full
 * ServiceResult wrapper ({ isSuccess, data, ... }) while a few (e.g. GET /Project/{id})
 * return the bare payload. This accepts either.
 */
export function unwrap<T>(body: unknown): T {
  if (body && typeof body === 'object' && 'isSuccess' in body && 'data' in body) {
    return (body as ServiceResult<T>).data as T;
  }
  return body as T;
}

export function unwrapList<T>(body: unknown): T[] {
  return unwrap<T[] | null>(body) ?? [];
}

export interface ApiError {
  /** Short, user-facing sentence. */
  message: string;
  /** Extra detail lines (validation failures etc.). */
  details: string[];
  status: number;
}

/** Turns any HTTP failure into something we can show. Handles the API's ErrorResponse and ASP.NET ProblemDetails. */
export function parseApiError(err: unknown): ApiError {
  if (!(err instanceof HttpErrorResponse)) {
    const message = err instanceof Error ? err.message : 'Something went wrong.';
    return { message, details: [], status: -1 };
  }

  const status = err.status;
  const body = err.error as Record<string, unknown> | string | null;
  const details: string[] = [];
  let message = '';

  if (body && typeof body === 'object') {
    if (typeof body['message'] === 'string') message = body['message'];
    else if (typeof body['title'] === 'string') message = body['title'];

    const errors = body['errors'];
    if (Array.isArray(errors)) {
      details.push(...errors.filter((e): e is string => typeof e === 'string' && !!e));
    } else if (errors && typeof errors === 'object') {
      for (const value of Object.values(errors)) {
        if (Array.isArray(value)) details.push(...value.map(String));
      }
    }
  } else if (typeof body === 'string' && body.length < 200) {
    message = body;
  }

  if (status === 0) {
    message = "Can't reach the server. Check that the API is running.";
  } else if (status === 401) {
    message = 'Your session has expired. Sign in again.';
  } else if (status === 403) {
    message = "You don't have permission to do that.";
  } else if (status >= 500 && !message) {
    message = 'The server hit an error. Try again in a moment.';
  } else if (!message) {
    message = 'The request failed.';
  }

  return { message, details: details.filter((d) => d !== message), status };
}

/** One-line version of parseApiError for toasts. */
export function errorText(err: unknown): string {
  const { message, details } = parseApiError(err);
  return details.length ? `${message} ${details[0]}` : message;
}
