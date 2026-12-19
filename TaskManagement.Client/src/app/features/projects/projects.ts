import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { errorText } from '../../core/api-utils';
import { AuthService } from '../../core/auth.service';
import { ConfirmService } from '../../core/confirm.service';
import { formatDate, todayIso } from '../../core/date-utils';
import { PROJECT_STATUSES, Project, ProjectStatus } from '../../core/models';
import { projectTimeline } from '../../core/project-timeline';
import { ProjectService } from '../../core/project.service';
import { PROJECT_STATUS_META } from '../../core/status';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../shared/icon';
import { StatusBadge } from '../../shared/status-badge';
import { ProjectForm } from './project-form';

@Component({
  selector: 'app-projects',
  imports: [RouterLink, Icon, StatusBadge, ProjectForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './projects.html',
  styleUrl: './projects.scss',
})
export class Projects implements OnInit {
  private readonly api = inject(ProjectService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);

  protected readonly statuses = PROJECT_STATUSES;
  protected readonly meta = PROJECT_STATUS_META;
  private readonly today = todayIso();

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly projects = signal<Project[]>([]);
  protected readonly query = signal('');
  protected readonly statusFilter = signal<ProjectStatus | ''>('');

  protected readonly editing = signal<Project | null>(null);
  protected readonly creating = signal(false);

  protected readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase();
    const status = this.statusFilter();
    const closed = (s: ProjectStatus) => s === 'Completed' || s === 'Cancelled';

    return this.projects()
      .filter((p) => !status || p.status === status)
      .filter((p) => !q || p.title.toLowerCase().includes(q) || (p.description ?? '').toLowerCase().includes(q))
      .sort((a, b) => Number(closed(a.status)) - Number(closed(b.status)) || a.dueDate.localeCompare(b.dueDate))
      .map((project) => ({
        project,
        timeline: projectTimeline(project, this.today),
        range: `${formatDate(project.startDate)} to ${formatDate(project.dueDate)}`,
      }));
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.projects.set(list);
          this.loading.set(false);
        },
        error: (e: unknown) => {
          this.error.set(errorText(e));
          this.loading.set(false);
        },
      });
  }

  protected onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected onStatusFilter(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value as ProjectStatus | '');
  }

  protected onSaved(kind: 'created' | 'updated'): void {
    this.creating.set(false);
    this.editing.set(null);
    this.toast.success(kind === 'created' ? 'Project created' : 'Project saved');
    this.load();
  }

  protected async remove(project: Project): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Delete this project?',
      message: `“${project.title}” will be permanently removed.`,
      confirmLabel: 'Delete project',
      danger: true,
    });
    if (!ok) return;

    this.api.delete(project.id).subscribe({
      next: () => {
        this.toast.success('Project deleted');
        this.load();
      },
      error: (e: unknown) => this.toast.error(errorText(e)),
    });
  }
}
