import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { errorText } from '../../core/api-utils';
import { AuthService } from '../../core/auth.service';
import { formatDate, todayIso } from '../../core/date-utils';
import { Project, TASK_STATUSES, TaskItem, TaskStatus } from '../../core/models';
import { ProjectService } from '../../core/project.service';
import { TASK_STATUS_META, dueInfo, isOpen } from '../../core/status';
import { changeTaskStatus } from '../../core/task-actions';
import { TaskService } from '../../core/task.service';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../shared/icon';
import { StatusIcon } from '../../shared/status-badge';
import { StatusChange, TaskTable } from '../../shared/task-table';
import { TaskForm } from './task-form';

type Scope = 'mine' | 'all';
type View = 'list' | 'board';
const VIEW_KEY = 'taskmanagement.tasks.view';

function savedView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'board' ? 'board' : 'list';
  } catch {
    return 'list';
  }
}

@Component({
  selector: 'app-tasks',
  imports: [Icon, StatusIcon, TaskTable, TaskForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tasks.html',
  styleUrl: './tasks.scss',
})
export class Tasks implements OnInit {
  private readonly api = inject(TaskService);
  private readonly projectsApi = inject(ProjectService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);

  protected readonly statuses = TASK_STATUSES;
  protected readonly meta = TASK_STATUS_META;
  private readonly today = todayIso();

  // Data
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly tasks = signal<TaskItem[]>([]);
  protected readonly projects = signal<Project[]>([]);

  // Filters
  protected readonly query = signal('');
  protected readonly statusFilter = signal<TaskStatus | ''>('');
  protected readonly projectFilter = signal(0);
  protected readonly scope = signal<Scope>(this.auth.isAdmin() ? 'all' : 'mine');
  protected readonly view = signal<View>(savedView());

  // Dialogs
  protected readonly editing = signal<TaskItem | null>(null);
  protected readonly creating = signal(false);

  // Board drag state
  protected readonly dragOver = signal<TaskStatus | null>(null);
  private dragId: number | null = null;

  private loadSub?: Subscription;

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const status = this.statusFilter();
    return this.tasks()
      .filter((t) => !status || t.status === status)
      .filter(
        (t) => !q || t.title.toLowerCase().includes(q) || (t.description ?? '').toLowerCase().includes(q),
      )
      .sort((a, b) => {
        // Open work first, soonest due date first.
        const open = Number(isOpen(b.status)) - Number(isOpen(a.status));
        return open || a.dueDate.localeCompare(b.dueDate);
      });
  });

  protected readonly columns = computed(() => {
    const items = this.filtered();
    return TASK_STATUSES.map((status) => ({
      status,
      meta: TASK_STATUS_META[status],
      tasks: items.filter((t) => t.status === status),
    })).filter((c) => c.status !== 'Overdue' || c.tasks.length > 0);
  });

  protected readonly hasFilters = computed(
    () => !!this.query().trim() || !!this.statusFilter(),
  );

  protected readonly countLabel = computed(() => {
    const shown = this.filtered().length;
    const total = this.tasks().length;
    const noun = total === 1 ? 'task' : 'tasks';
    return shown === total ? `${total} ${noun}` : `${shown} of ${total} ${noun}`;
  });

  ngOnInit(): void {
    this.projectsApi
      .list()
      .pipe(
        catchError(() => of([] as Project[])),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((p) => this.projects.set(p));

    this.load();

    // Deep links: /tasks?task=12 opens a task, /tasks?new=1 opens the create dialog.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const taskId = Number(params.get('task'));
      if (taskId > 0) this.openById(taskId);
      if (params.has('new') && this.auth.isAdmin()) this.creating.set(true);
      if (params.has('task') || params.has('new')) {
        void this.router.navigate([], { queryParams: { task: null, new: null }, queryParamsHandling: 'merge', replaceUrl: true });
      }
    });
  }

  protected load(): void {
    this.loadSub?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);

    const projectId = this.projectFilter();
    const source$ = projectId
      ? this.api.forProject(projectId)
      : this.scope() === 'all'
        ? this.api.all()
        : this.api.forUser(this.auth.userId());

    this.loadSub = source$.subscribe({
      next: (tasks) => {
        this.tasks.set(tasks);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.error.set(errorText(e));
        this.loading.set(false);
      },
    });
  }

  private openById(id: number): void {
    this.api.get(id).subscribe({
      next: (task) => this.editing.set(task),
      error: (e: unknown) => this.toast.error(errorText(e)),
    });
  }

  // --- Filter handlers -----------------------------------------------------------------------

  protected onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected setScope(scope: Scope): void {
    if (this.scope() === scope) return;
    this.scope.set(scope);
    this.load();
  }

  protected setProject(event: Event): void {
    this.projectFilter.set(Number((event.target as HTMLSelectElement).value));
    this.load();
  }

  protected setStatus(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value as TaskStatus | '');
  }

  protected setView(view: View): void {
    this.view.set(view);
    try {
      localStorage.setItem(VIEW_KEY, view);
    } catch {
      /* ignore */
    }
  }

  protected clearFilters(): void {
    this.query.set('');
    this.statusFilter.set('');
  }

  // --- Actions -------------------------------------------------------------------------------

  protected onStatus(change: StatusChange): void {
    changeTaskStatus(this.api, this.toast, this.tasks, change.task, change.status);
  }

  protected onSaved(kind: 'created' | 'updated'): void {
    this.editing.set(null);
    this.creating.set(false);
    this.toast.success(kind === 'created' ? 'Task created' : 'Task saved');
    this.load();
  }

  protected onDeleted(): void {
    this.editing.set(null);
    this.toast.success('Task deleted');
    this.load();
  }

  // --- Board drag and drop -------------------------------------------------------------------
  // Dragging is a mouse/touch shortcut. The keyboard path is: open the card, change its status.

  protected onDragStart(event: DragEvent, task: TaskItem): void {
    if (!this.auth.isAdmin()) return;
    this.dragId = task.id;
    event.dataTransfer?.setData('text/plain', String(task.id));
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  }

  protected onDragOver(event: DragEvent, status: TaskStatus): void {
    if (this.dragId === null) return;
    event.preventDefault();
    this.dragOver.set(status);
  }

  protected onDrop(event: DragEvent, status: TaskStatus): void {
    event.preventDefault();
    if (!this.auth.isAdmin()) return this.endDrag();
    const task = this.tasks().find((t) => t.id === this.dragId);
    this.endDrag();
    if (task && task.status !== status) changeTaskStatus(this.api, this.toast, this.tasks, task, status);
  }

  protected endDrag(): void {
    this.dragId = null;
    this.dragOver.set(null);
  }

  protected due(task: TaskItem) {
    const info = dueInfo(task, this.today);
    return { ...info, label: formatDate(task.dueDate) };
  }
}
