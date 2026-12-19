import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { errorText } from '../../core/api-utils';
import { AuthService } from '../../core/auth.service';
import { addDays, diffDays, formatDate, formatLongDate, formatWeekday, todayIso } from '../../core/date-utils';
import { Project, TASK_STATUSES, TaskItem } from '../../core/models';
import { ProjectService } from '../../core/project.service';
import { TASK_STATUS_META, isOpen } from '../../core/status';
import { changeTaskStatus } from '../../core/task-actions';
import { TaskService } from '../../core/task.service';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../shared/icon';
import { StatusIcon } from '../../shared/status-badge';
import { StatusChange, TaskTable } from '../../shared/task-table';

interface AgendaGroup {
  key: string;
  kind: 'late' | 'day' | 'later';
  label: string;
  sub: string;
  tasks: TaskItem[];
}

const LATER_LIMIT = 6;

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, Icon, StatusIcon, TaskTable],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard implements OnInit {
  private readonly tasksApi = inject(TaskService);
  private readonly projectsApi = inject(ProjectService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);

  protected readonly dateTitle = formatLongDate();
  private readonly today = todayIso();

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly tasks = signal<TaskItem[]>([]);
  protected readonly projects = signal<Project[]>([]);

  protected readonly open = computed(() => this.tasks().filter((t) => isOpen(t.status)));
  protected readonly overdueCount = computed(
    () => this.open().filter((t) => t.dueDate.slice(0, 10) < this.today).length,
  );
  protected readonly dueThisWeek = computed(
    () =>
      this.open().filter((t) => {
        const d = diffDays(this.today, t.dueDate);
        return d >= 0 && d <= 6;
      }).length,
  );

  protected readonly summary = computed(() => {
    if (this.tasks().length === 0) return this.auth.isAdmin() ? 'No tasks across your projects yet.' : 'Nothing is assigned to you yet.';
    const parts: string[] = [];
    if (this.overdueCount()) parts.push(`${this.overdueCount()} overdue`);
    parts.push(`${this.dueThisWeek()} due in the next 7 days`);
    return parts.join(', ') + '.';
  });

  protected readonly groups = computed<AgendaGroup[]>(() => {
    const open = [...this.open()].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const groups: AgendaGroup[] = [];

    const late = open.filter((t) => t.dueDate.slice(0, 10) < this.today);
    if (late.length) {
      groups.push({ key: 'late', kind: 'late', label: 'Overdue', sub: 'Past their due date', tasks: late });
    }

    for (let i = 0; i < 7; i++) {
      const day = addDays(this.today, i);
      const tasks = open.filter((t) => t.dueDate.slice(0, 10) === day);
      if (!tasks.length) continue;
      groups.push({
        key: day,
        kind: 'day',
        label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : formatWeekday(day),
        sub: formatDate(day),
        tasks,
      });
    }

    const later = open.filter((t) => diffDays(this.today, t.dueDate) > 6);
    if (later.length) {
      groups.push({
        key: 'later',
        kind: 'later',
        label: 'Later',
        sub: later.length > LATER_LIMIT ? `Next ${LATER_LIMIT} of ${later.length}` : 'After the next 7 days',
        tasks: later.slice(0, LATER_LIMIT),
      });
    }
    return groups;
  });

  protected readonly mix = computed(() => {
    const all = this.tasks();
    const total = all.length;
    return TASK_STATUSES.map((status) => {
      const count = all.filter((t) => t.status === status).length;
      return { status, count, meta: TASK_STATUS_META[status], pct: total ? (count / total) * 100 : 0 };
    }).filter((s) => s.count > 0);
  });

  protected readonly activeProjects = computed(() =>
    this.projects()
      .filter((p) => p.status !== 'Completed' && p.status !== 'Cancelled')
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 5)
      .map((p) => ({ project: p, due: this.projectDue(p) })),
  );

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);

    // Admins oversee everything; everyone else sees what is assigned to them.
    const tasks$ = this.auth.isAdmin() ? this.tasksApi.all() : this.tasksApi.forUser(this.auth.userId());

    forkJoin({ tasks: tasks$, projects: this.projectsApi.list() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ tasks, projects }) => {
          this.tasks.set(tasks);
          this.projects.set(projects);
          this.loading.set(false);
        },
        error: (e: unknown) => {
          this.error.set(errorText(e));
          this.loading.set(false);
        },
      });
  }

  protected onStatus(change: StatusChange): void {
    changeTaskStatus(this.tasksApi, this.toast, this.tasks, change.task, change.status);
  }

  protected openTask(task: TaskItem): void {
    void this.router.navigate(['/tasks'], { queryParams: { task: task.id } });
  }

  private projectDue(p: Project): string {
    const d = diffDays(this.today, p.dueDate);
    if (d < 0) return d === -1 ? '1 day past due' : `${-d} days past due`;
    if (d === 0) return 'Due today';
    if (d === 1) return 'Due tomorrow';
    return `Due ${formatDate(p.dueDate)}`;
  }
}
