import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API, unwrap, unwrapList } from './api-utils';
import { CreateTaskRequest, TaskItem, TaskStatus, UpdateTaskRequest, UserSummary } from './models';

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly http = inject(HttpClient);

  all(): Observable<TaskItem[]> {
    return this.http.get<unknown>(`${API}/Task`).pipe(map((b) => unwrapList<TaskItem>(b)));
  }

  forUser(userId: number): Observable<TaskItem[]> {
    return this.http
      .get<unknown>(`${API}/Task/user/${userId}`)
      .pipe(map((b) => unwrapList<TaskItem>(b)));
  }

  forProject(projectId: number): Observable<TaskItem[]> {
    return this.http
      .get<unknown>(`${API}/Task/project/${projectId}`)
      .pipe(map((b) => unwrapList<TaskItem>(b)));
  }

  get(id: number): Observable<TaskItem> {
    return this.http.get<unknown>(`${API}/Task/${id}`).pipe(map((b) => unwrap<TaskItem>(b)));
  }

  create(request: CreateTaskRequest): Observable<void> {
    return this.http.post<void>(`${API}/Task`, request);
  }

  update(request: UpdateTaskRequest): Observable<void> {
    return this.http.put<void>(`${API}/Task`, request);
  }

  changeStatus(id: number, status: TaskStatus): Observable<void> {
    return this.http.patch<void>(`${API}/Task/${id}/status/${status}`, null);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${API}/Task/${id}`);
  }

  /** Admin only. */
  assignees(taskId: number): Observable<UserSummary[]> {
    return this.http
      .get<unknown>(`${API}/Task/${taskId}/users`)
      .pipe(map((b) => unwrapList<UserSummary>(b)));
  }

  /** Admin only. */
  assign(taskId: number, userId: number): Observable<void> {
    return this.http.post<void>(`${API}/Task/${taskId}/users/${userId}`, null);
  }

  /** Admin only. */
  unassign(taskId: number, userId: number): Observable<void> {
    return this.http.delete<void>(`${API}/Task/${taskId}/users/${userId}`);
  }
}
