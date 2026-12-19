import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { HubConnection, HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { EMPTY, Observable, catchError, firstValueFrom, map, tap } from 'rxjs';
import { API, unwrapList } from './api-utils';
import { AuthService } from './auth.service';
import { AppNotification, NotificationStatus } from './models';
import { ToastService } from './toast.service';

/** Hub endpoint (NotificationHub.Route on the API). Under /api so the dev proxy forwards it. */
const HUB_URL = `${API}/hubs/notifications`;
/** Hub method the server calls for every new notification (NotificationHub.NotificationReceived). */
const RECEIVED = 'notificationReceived';
/** Refresh the access token if it expires within this window, so (re)connecting never sends a dead token. */
const TOKEN_SKEW_MS = 15_000;
/** Delay before starting over after the first connect attempt or an automatic-reconnect run gives up. */
const RESTART_MS = 10_000;

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  private readonly _items = signal<AppNotification[]>([]);
  readonly items = this._items.asReadonly();
  readonly unreadCount = computed(() => this._items().filter((n) => n.status === 'Unread').length);
  readonly loaded = signal(false);

  private connection?: HubConnection;
  private restartTimer?: ReturnType<typeof setTimeout>;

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
   * Opens the live connection: the server pushes each new notification the moment it is stored.
   * Call from a component that lives as long as the signed-in session (the shell); undo with disconnect().
   *
   * The list is loaded over HTTP once up front, and again after every (re)connect, so anything that
   * arrived while the socket was down is picked up. There is no timer polling.
   */
  connect(): void {
    if (this.connection) return;

    const connection = new HubConnectionBuilder()
      .withUrl(HUB_URL, { accessTokenFactory: () => this.freshToken() })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    connection.on(RECEIVED, (n: AppNotification) => this.receive(n));
    connection.onreconnected(() => this.sync());
    // Automatic reconnect gives up after a few attempts; start over instead of staying silent forever.
    connection.onclose(() => this.scheduleRestart(connection));

    this.connection = connection;
    this.sync();
    void this.start(connection);
  }

  disconnect(): void {
    clearTimeout(this.restartTimer);
    const connection = this.connection;
    this.connection = undefined;
    if (connection) void connection.stop();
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

  private async start(connection: HubConnection): Promise<void> {
    try {
      await connection.start();
      // Anything stored between the first fetch and the socket opening would otherwise be missed.
      this.sync();
    } catch {
      this.scheduleRestart(connection);
    }
  }

  private scheduleRestart(connection: HubConnection): void {
    if (this.connection !== connection) return; // disconnected on purpose
    clearTimeout(this.restartTimer);
    this.restartTimer = setTimeout(() => void this.start(connection), RESTART_MS);
  }

  private sync(): void {
    this.fetch()
      .pipe(catchError(() => EMPTY))
      .subscribe();
  }

  /** A pushed notification: add it (or replace it if a fetch already delivered it) and tell the user. */
  private receive(n: AppNotification): void {
    const isNew = !this._items().some((x) => x.id === n.id);
    this._items.update((list) => (isNew ? [n, ...list] : list.map((x) => (x.id === n.id ? n : x))));
    if (isNew && n.status === 'Unread') this.toast.info(n.message ?? n.title);
  }

  /** SignalR asks for a token on every connect and reconnect; the access token is short-lived. */
  private async freshToken(): Promise<string> {
    const session = this.auth.session();
    if (!session) return '';
    const expiresAt = Date.parse(session.expiresAt);
    if (Number.isFinite(expiresAt) && expiresAt - Date.now() < TOKEN_SKEW_MS) {
      try {
        return await firstValueFrom(this.auth.refresh());
      } catch {
        /* fall through: the server will reject it and the next restart tries again */
      }
    }
    return session.token;
  }

  private setStatus(id: number, status: NotificationStatus): void {
    this._items.update((list) => list.map((n) => (n.id === id ? { ...n, status } : n)));
  }
}
