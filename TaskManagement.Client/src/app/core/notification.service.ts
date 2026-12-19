import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  EMPTY,
  Observable,
  catchError,
  filter,
  fromEvent,
  map,
  merge,
  switchMap,
  tap,
  timer,
} from 'rxjs';
import { API, unwrapList } from './api-utils';
import { AppNotification, NotificationStatus } from './models';

/** The API has no push channel (see README), so clients poll. */
const POLL_MS = 30_000;

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly http = inject(HttpClient);

  private readonly _items = signal<AppNotification[]>([]);
  readonly items = this._items.asReadonly();
  readonly unreadCount = computed(() => this._items().filter((n) => n.status === 'Unread').length);
  readonly loaded = signal(false);

  fetch(): Observable<AppNotification[]> {
    return this.http.get<unknown>(`${API}/Notification`).pipe(
      map((b) => unwrapList<AppNotification>(b)),
      tap((items) => {
        this._items.set(items);
        this.loaded.set(true);
      }),
    );
  }

  /**
   * Polls while the tab is visible, and refreshes right away when the user returns to the tab.
   * Call from a component that lives as long as the signed-in session (the shell).
   */
  startPolling(destroyRef: DestroyRef): void {
    merge(timer(0, POLL_MS), fromEvent(document, 'visibilitychange'))
      .pipe(
        filter(() => !document.hidden),
        switchMap(() => this.fetch().pipe(catchError(() => EMPTY))),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe();
  }

  markRead(id: number): Observable<void> {
    return this.http
      .patch<void>(`${API}/Notification/${id}/read`, null)
      .pipe(tap(() => this.setStatus(id, 'Read')));
  }

  archive(id: number): Observable<void> {
    return this.http
      .patch<void>(`${API}/Notification/${id}/archive`, null)
      .pipe(tap(() => this.setStatus(id, 'Archived')));
  }

  reset(): void {
    this._items.set([]);
    this.loaded.set(false);
  }

  private setStatus(id: number, status: NotificationStatus): void {
    this._items.update((list) => list.map((n) => (n.id === id ? { ...n, status } : n)));
  }
}
