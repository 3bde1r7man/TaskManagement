import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { EMPTY, Observable, catchError, finalize, map, shareReplay, tap, throwError } from 'rxjs';
import { API } from './api-utils';
import { AuthResponse, LoginRequest, RegisterRequest, Role } from './models';

export interface Session {
  userId: number;
  role: Role;
  email: string;
  token: string;
  refreshToken: string;
  /** ISO timestamp the access token stops being valid. */
  expiresAt: string;
}

const STORAGE_KEY = 'taskmanagement.session';

/** Reads the `email` claim out of a JWT without verifying it (the server does that). */
function emailFromToken(token: string): string | null {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(payload)
        .split('')
        .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join(''),
    );
    const claims = JSON.parse(json) as Record<string, unknown>;
    return typeof claims['email'] === 'string' ? claims['email'] : null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _session = signal<Session | null>(this.restore());
  readonly session = this._session.asReadonly();
  readonly isAuthenticated = computed(() => this._session() !== null);
  readonly isAdmin = computed(() => this._session()?.role === 'Admin');
  readonly userId = computed(() => this._session()?.userId ?? 0);
  readonly email = computed(() => this._session()?.email ?? '');
  readonly role = computed(() => this._session()?.role ?? 'User');

  /** Shared in-flight refresh so parallel 401s trigger a single refresh-token call. */
  private refreshing$?: Observable<string>;

  login(request: LoginRequest): Observable<void> {
    return this.http
      .post<AuthResponse>(`${API}/auth/login`, request)
      .pipe(map((res) => this.apply(res, request.email)));
  }

  register(request: RegisterRequest): Observable<void> {
    return this.http
      .post<AuthResponse>(`${API}/auth/register`, request)
      .pipe(map((res) => this.apply(res, request.email)));
  }

  /** Exchanges the refresh token for a new access token. Resolves with the new access token. */
  refresh(): Observable<string> {
    const current = this._session();
    if (!current) return throwError(() => new Error('Not signed in'));

    this.refreshing$ ??= this.http
      .post<AuthResponse>(`${API}/auth/refresh-token`, {
        token: current.token,
        refreshToken: current.refreshToken,
      })
      .pipe(
        map((res) => {
          this.apply(res, current.email);
          return res.token as string;
        }),
        finalize(() => (this.refreshing$ = undefined)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    return this.refreshing$;
  }

  /** Ends the session. Tells the server (best effort), clears local state, and goes to the login page. */
  logout(): void {
    const hadSession = this._session() !== null;
    if (hadSession) {
      this.http
        .post(`${API}/auth/logout`, null)
        .pipe(catchError(() => EMPTY))
        .subscribe();
    }
    this.clear();
    void this.router.navigate(['/login']);
  }

  /** Drops the local session without calling the server (used when the server already rejected us). */
  expire(): void {
    if (!this._session()) return;
    this.clear();
    void this.router.navigate(['/login'], {
      queryParams: { returnUrl: this.router.url, expired: 1 },
    });
  }

  private clear(): void {
    this._session.set(null);
    this.refreshing$ = undefined;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage unavailable */
    }
  }

  private apply(res: AuthResponse, fallbackEmail: string): void {
    if (!res.token || !res.refreshToken) {
      throw new Error('The server did not return a session token.');
    }
    const session: Session = {
      userId: res.userId,
      role: res.userRole === 'Admin' ? 'Admin' : 'User',
      email: emailFromToken(res.token) ?? fallbackEmail,
      token: res.token,
      refreshToken: res.refreshToken,
      expiresAt: res.expiresIn,
    };
    this._session.set(session);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      /* storage unavailable: the session lives for this tab only */
    }
  }

  private restore(): Session | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw) as Session;
      return s?.token && s?.refreshToken && s?.userId ? s : null;
    } catch {
      return null;
    }
  }
}
