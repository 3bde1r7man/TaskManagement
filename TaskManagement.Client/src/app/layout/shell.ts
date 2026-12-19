import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { NotificationService } from '../core/notification.service';
import { ConfirmHost } from '../shared/confirm-host';
import { Icon } from '../shared/icon';
import { ToastHost } from '../shared/toast-host';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, ToastHost, ConfirmHost],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly notifications = inject(NotificationService);

  protected readonly navOpen = signal(false);
  protected readonly initial = computed(() => (this.auth.email().charAt(0) || '?').toUpperCase());
  protected readonly badge = computed(() => {
    const n = this.notifications.unreadCount();
    return n > 99 ? '99+' : String(n);
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.notifications.connect();
    destroyRef.onDestroy(() => {
      this.notifications.disconnect();
      this.notifications.reset();
    });
  }
}
