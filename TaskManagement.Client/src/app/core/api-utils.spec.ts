import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { errorText, parseApiError, unwrap, unwrapList } from './api-utils';

describe('unwrap', () => {
  it('extracts data from the ServiceResult wrapper', () => {
    expect(unwrap<number[]>({ isSuccess: true, message: '', data: [1, 2], errors: [] })).toEqual([1, 2]);
  });

  it('passes bare payloads through (GET /Project/{id} style)', () => {
    expect(unwrap<{ id: number }>({ id: 7, title: 'x' })).toEqual({ id: 7, title: 'x' });
  });

  it('turns a null list into an empty array', () => {
    expect(unwrapList({ isSuccess: true, message: '', data: null, errors: [] })).toEqual([]);
  });
});

describe('parseApiError', () => {
  const http = (status: number, error: unknown) => new HttpErrorResponse({ status, error });

  it('reads the API ErrorResponse shape', () => {
    const e = parseApiError(http(400, { message: 'Registration failed', errors: ['Email is taken.'] }));
    expect(e.message).toBe('Registration failed');
    expect(e.details).toEqual(['Email is taken.']);
  });

  it('flattens ASP.NET ValidationProblemDetails', () => {
    const e = parseApiError(http(400, { title: 'Validation failed', errors: { Title: ['Title is required.'], Due: ['Bad date.'] } }));
    expect(e.details).toEqual(['Title is required.', 'Bad date.']);
  });

  it('explains an unreachable server', () => {
    expect(parseApiError(http(0, null)).message).toMatch(/can't reach the server/i);
  });

  it('maps 403 to a permission message regardless of body', () => {
    expect(parseApiError(http(403, null)).message).toMatch(/permission/i);
  });

  it('does not repeat the message in the details', () => {
    expect(parseApiError(http(400, { message: 'Nope', errors: ['Nope', 'Other'] })).details).toEqual(['Other']);
  });

  it('errorText joins message and first detail', () => {
    expect(errorText(http(400, { message: 'Failed.', errors: ['Because.'] }))).toBe('Failed. Because.');
  });
});
