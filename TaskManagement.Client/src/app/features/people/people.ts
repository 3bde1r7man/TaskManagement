import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { errorText } from '../../core/api-utils';
import { AuthService } from '../../core/auth.service';
import { ConfirmService } from '../../core/confirm.service';
import { UserSummary } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { UserService } from '../../core/user.service';
import { Icon } from '../../shared/icon';

/** Admin-only: everyone with an account, and the way to promote a user to admin. */
@Component({
  selector: 'app-people',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './people.html',
  styleUrl: './people.scss',
})
export class People implements OnInit {
  private readonly api = inject(UserService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  protected readonly auth = inject(AuthService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly query = signal('');
  /** Id of the person being promoted right now. */
  protected readonly busyId = signal<number | null>(null);

  protected readonly users = computed(() => this.api.users() ?? []);
  protected readonly adminCount = computed(() => this.users().filter((u) => u.role === 'Admin').length);
  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.users().filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  });
  protected readonly countLabel = computed(() => {
    const total = this.users().length;
    return `${total} ${total === 1 ? 'person' : 'people'}, ${this.adminCount()} ${this.adminCount() === 1 ? 'admin' : 'admins'}`;
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.list().subscribe({
      next: () => this.loading.set(false),
      error: (e: unknown) => {
        this.error.set(errorText(e));
        this.loading.set(false);
      },
    });
  }

  protected onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected initial(user: UserSummary): string {
    return (user.name || user.email).charAt(0).toUpperCase();
  }

  protected async promote(user: UserSummary): Promise<void> {
    if (this.busyId() !== null) return;
    const ok = await this.confirm.ask({
      title: `Make ${user.name} an admin?`,
      message:
        'Admins can create projects and tasks, change task status, manage members and assignees, and promote other people. This can’t be undone from here.',
      confirmLabel: 'Make admin',
    });
    if (!ok) return;

    this.busyId.set(user.id);
    this.api.promote(user.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success(`${user.name} is now an admin. They get admin access the next time they sign in.`);
      },
      error: (e: unknown) => {
        this.busyId.set(null);
        this.toast.error(errorText(e));
      },
    });
  }
}
