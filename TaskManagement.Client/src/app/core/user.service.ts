import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { API, unwrap, unwrapList } from './api-utils';
import { UserSummary } from './models';

/** Admin-only user directory: feeds the member/assignee pickers and the People page. */
@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);

  private readonly _users = signal<UserSummary[] | null>(null);
  /** Last list fetched, or null before the first load. Shared so pickers open instantly. */
  readonly users = this._users.asReadonly();

  /** GET /api/User. Always hits the server so newly registered people show up. */
  list(): Observable<UserSummary[]> {
    return this.http.get<unknown>(`${API}/User`).pipe(
      map((b) => unwrapList<UserSummary>(b)),
      tap((users) => this._users.set(users)),
    );
  }

  /** POST /api/User/{id}/promote */
  promote(id: number): Observable<UserSummary> {
    return this.http.post<unknown>(`${API}/User/${id}/promote`, null).pipe(
      map((b) => unwrap<UserSummary>(b)),
      tap((updated) =>
        this._users.update((list) => list?.map((u) => (u.id === id ? { ...u, ...updated } : u)) ?? list),
      ),
    );
  }
}
