import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ApiError, errorText, parseApiError } from '../../core/api-utils';
import { AuthService } from '../../core/auth.service';
import { ConfirmService } from '../../core/confirm.service';
import { CreateTaskRequest, Project, TASK_STATUSES, TaskItem, TaskStatus, UserSummary } from '../../core/models';
import { TASK_STATUS_META } from '../../core/status';
import { TaskService } from '../../core/task.service';
import { Icon } from '../../shared/icon';
import { Modal } from '../../shared/modal';

function dateOrder(group: AbstractControl): ValidationErrors | null {
  const start = group.get('startDate')?.value as string;
  const due = group.get('dueDate')?.value as string;
  return start && due && start > due ? { dateOrder: true } : null;
}

/** Create / edit dialog for a task. Admins can also manage assignees when editing. */
@Component({
  selector: 'app-task-form',
  imports: [ReactiveFormsModule, Modal, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './task-form.html',
  styleUrl: './task-form.scss',
})
export class TaskForm implements OnInit {
  private readonly tasks = inject(TaskService);
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(ConfirmService);
  private readonly fb = inject(FormBuilder);

  /** The task being edited, or null to create one. */
  readonly task = input<TaskItem | null>(null);
  /** Projects a new task can be added to. */
  readonly projects = input<Project[]>([]);
  readonly defaultProjectId = input<number | null>(null);

  readonly saved = output<'created' | 'updated'>();
  readonly deleted = output<void>();
  readonly closed = output<void>();

  protected readonly statuses = TASK_STATUSES;
  protected readonly statusLabel = (s: TaskStatus) => TASK_STATUS_META[s].label;
  protected readonly isAdmin = this.auth.isAdmin;
  protected readonly isEdit = computed(() => this.task() !== null);

  protected readonly form = this.fb.nonNullable.group(
    {
      title: ['', [Validators.required, Validators.maxLength(100)]],
      description: [''],
      projectId: [0, [Validators.required, Validators.min(1)]],
      status: ['Pending' as TaskStatus],
      startDate: [''],
      dueDate: ['', Validators.required],
    },
    { validators: dateOrder },
  );

  protected readonly busy = signal(false);
  protected readonly submitted = signal(false);
  protected readonly error = signal<ApiError | null>(null);

  // Assignee management (admin, edit mode)
  protected readonly assignees = signal<UserSummary[] | null>(null);
  protected readonly assigneeError = signal<string | null>(null);
  protected readonly assigneeBusy = signal(false);
  protected readonly newAssignee = new FormControl<number | null>(null, [Validators.required, Validators.min(1)]);

  ngOnInit(): void {
    const t = this.task();
    if (t) {
      this.form.patchValue({
        title: t.title,
        description: t.description ?? '',
        status: t.status,
        startDate: t.startDate?.slice(0, 10) ?? '',
        dueDate: t.dueDate?.slice(0, 10) ?? '',
      });
      this.form.controls.projectId.clearValidators();
      this.form.controls.projectId.updateValueAndValidity();
      if (this.isAdmin()) this.loadAssignees(t.id);
    } else {
      const initial = this.defaultProjectId() ?? this.projects()[0]?.id ?? 0;
      this.form.controls.projectId.setValue(initial);
    }
  }

  protected invalid(name: 'title' | 'projectId' | 'dueDate'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  protected save(): void {
    this.submitted.set(true);
    this.error.set(null);
    if (this.form.invalid || this.busy()) return;

    const v = this.form.getRawValue();
    const existing = this.task();
    this.busy.set(true);

    const request$ = existing
      ? this.tasks.update({
          id: existing.id,
          title: v.title.trim(),
          description: v.description.trim(),
          startDate: v.startDate || undefined,
          dueDate: v.dueDate,
          status: v.status,
        })
      : this.tasks.create({
          title: v.title.trim(),
          description: v.description.trim() || null,
          startDate: v.startDate || null,
          dueDate: v.dueDate,
          projectId: Number(v.projectId),
          status: v.status,
        } satisfies CreateTaskRequest);

    request$.subscribe({
      next: () => this.saved.emit(existing ? 'updated' : 'created'),
      error: (e: unknown) => {
        this.error.set(parseApiError(e));
        this.busy.set(false);
      },
    });
  }

  protected async remove(): Promise<void> {
    const t = this.task();
    if (!t || this.busy()) return;
    const ok = await this.confirm.ask({
      title: 'Delete this task?',
      message: `“${t.title}” will be permanently removed.`,
      confirmLabel: 'Delete task',
      danger: true,
    });
    if (!ok) return;

    this.busy.set(true);
    this.tasks.delete(t.id).subscribe({
      next: () => this.deleted.emit(),
      error: (e: unknown) => {
        this.error.set(parseApiError(e));
        this.busy.set(false);
      },
    });
  }

  // --- Assignees ---------------------------------------------------------------------------

  private loadAssignees(taskId: number): void {
    this.tasks.assignees(taskId).subscribe({
      next: (list) => this.assignees.set(list),
      error: (e: unknown) => {
        this.assignees.set([]);
        this.assigneeError.set(errorText(e));
      },
    });
  }

  protected addAssignee(): void {
    const t = this.task();
    if (!t || this.newAssignee.invalid || this.assigneeBusy()) {
      this.newAssignee.markAsTouched();
      return;
    }
    this.assigneeError.set(null);
    this.assigneeBusy.set(true);
    this.tasks.assign(t.id, Number(this.newAssignee.value)).subscribe({
      next: () => {
        this.newAssignee.reset();
        this.assigneeBusy.set(false);
        this.loadAssignees(t.id);
      },
      error: (e: unknown) => {
        this.assigneeError.set(errorText(e));
        this.assigneeBusy.set(false);
      },
    });
  }

  protected removeAssignee(user: UserSummary): void {
    const t = this.task();
    if (!t || this.assigneeBusy()) return;
    this.assigneeError.set(null);
    this.assigneeBusy.set(true);
    this.tasks.unassign(t.id, user.id).subscribe({
      next: () => {
        this.assigneeBusy.set(false);
        this.loadAssignees(t.id);
      },
      error: (e: unknown) => {
        this.assigneeError.set(errorText(e));
        this.assigneeBusy.set(false);
      },
    });
  }
}
