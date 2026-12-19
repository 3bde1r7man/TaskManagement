import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { API } from './api-utils';
import { AuthService } from './auth.service';

const PUBLIC_AUTH_ENDPOINTS = [`${API}/auth/login`, `${API}/auth/register`, `${API}/auth/refresh-token`];

const withToken = (req: HttpRequest<unknown>, token: string) =>
  req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });

/**
 * Adds the bearer token to API calls. If the API answers 401 (expired access token), it refreshes
 * the token once and replays the request; if that fails the user is sent back to the login page.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);

  const isApi = req.url.startsWith(`${API}/`);
  const isPublic = PUBLIC_AUTH_ENDPOINTS.some((url) => req.url.startsWith(url));
  const session = auth.session();

  if (!isApi || isPublic || !session) return next(req);

  return next(withToken(req, session.token)).pipe(
    catchError((error: unknown) => {
      const isUnauthorized = error instanceof HttpErrorResponse && error.status === 401;
      // Never try to refresh because logout itself failed.
      if (!isUnauthorized || req.url.startsWith(`${API}/auth/logout`)) {
        return throwError(() => error);
      }
      return auth.refresh().pipe(
        switchMap((token) => next(withToken(req, token))),
        catchError(() => {
          auth.expire();
          return throwError(() => error);
        }),
      );
    }),
  );
};
