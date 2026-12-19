import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API, unwrap, unwrapList } from './api-utils';
import { AuthService } from './auth.service';
import {
  CreateProjectRequest,
  Project,
  ProjectUsers,
  UpdateProjectRequest,
} from './models';

@Injectable({ providedIn: 'root' })
export class ProjectService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  /**
   * Projects visible to the signed-in user. The API splits this by role:
   * GET /Project is Admin-only, GET /Project/user is User-only.
   */
  list(): Observable<Project[]> {
    const url = this.auth.isAdmin() ? `${API}/Project` : `${API}/Project/user`;
    return this.http.get<unknown>(url).pipe(map((b) => unwrapList<Project>(b)));
  }

  get(id: number): Observable<Project> {
    return this.http.get<unknown>(`${API}/Project/${id}`).pipe(map((b) => unwrap<Project>(b)));
  }

  /** Admin only. */
  withUsers(id: number): Observable<ProjectUsers> {
    return this.http
      .get<unknown>(`${API}/Project/${id}/with-users`)
      .pipe(map((b) => unwrap<ProjectUsers>(b)));
  }

  /** Admin only. */
  create(request: CreateProjectRequest): Observable<void> {
    return this.http.post<void>(`${API}/Project`, request);
  }

  /** Admin only. */
  update(request: UpdateProjectRequest): Observable<void> {
    return this.http.put<void>(`${API}/Project`, request);
  }

  /** Admin only. */
  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${API}/Project/${id}`);
  }

  /** Admin only. */
  addUser(projectId: number, userId: number): Observable<void> {
    return this.http.post<void>(`${API}/Project/${projectId}/users/${userId}`, null);
  }

  /** Admin only. */
  removeUser(projectId: number, userId: number): Observable<void> {
    return this.http.delete<void>(`${API}/Project/${projectId}/users/${userId}`);
  }
}
