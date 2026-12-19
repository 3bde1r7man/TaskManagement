import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { errorText } from '../../core/api-utils';
import { parseServerUtc, timeAgo } from '../../core/date-utils';
import { AppNotification } from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../shared/icon';

type Filter = 'unread' | 'all' | 'archived';

@Component({
  selector: 'app-notifications',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notifications.html',
  styleUrl: './notifications.scss',
})
export class Notifications implements OnInit {
  protected readonly service = inject(NotificationService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly filter = signal<Filter>('unread');
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected readonly unread = computed(() => this.service.items().filter((n) => n.status === 'Unread'));
  protected readonly archivedCount = computed(() => this.service.items().filter((n) => n.status === 'Archived').length);

  protected readonly rows = computed(() => {
    const f = this.filter();
    return this.service
      .items()
      .filter((n) => (f === 'archived' ? n.status === 'Archived' : f === 'unread' ? n.status === 'Unread' : n.status !== 'Archived'))
      .map((n) => ({ n, when: timeAgo(parseServerUtc(n.createdAt)), kind: n.entityType?.toLowerCase() ?? '' }));
  });

  ngOnInit(): void {
    this.refresh();
  }

  protected refresh(): void {
    this.error.set(null);
    this.service.fetch().subscribe({ error: (e: unknown) => this.error.set(errorText(e)) });
  }

  protected open(n: AppNotification): void {
    if (n.status === 'Unread') this.service.markRead(n.id).subscribe({ error: () => undefined });

    if (n.entityType === 'Task' && n.entityId) {
      void this.router.navigate(['/tasks'], { queryParams: { task: n.entityId } });
    } else if (n.entityType === 'Project' && n.entityId) {
      void this.router.navigate(['/projects', n.entityId]);
    }
  }

  protected canOpen(n: AppNotification): boolean {
    return !!n.entityId && (n.entityType === 'Task' || n.entityType === 'Project');
  }

  protected markRead(n: AppNotification): void {
    this.service.markRead(n.id).subscribe({ error: (e: unknown) => this.toast.error(errorText(e)) });
  }

  protected archive(n: AppNotification): void {
    this.service.archive(n.id).subscribe({
      next: () => this.toast.success('Notification archived'),
      error: (e: unknown) => this.toast.error(errorText(e)),
    });
  }

  protected markAllRead(): void {
    const unread = this.unread();
    if (!unread.length || this.busy()) return;
    this.busy.set(true);
    forkJoin(unread.map((n) => this.service.markRead(n.id))).subscribe({
      next: () => this.busy.set(false),
      error: (e: unknown) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
