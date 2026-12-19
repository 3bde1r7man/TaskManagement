import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { errorText } from '../../core/api-utils';
import { AuthService } from '../../core/auth.service';
import { ConfirmService } from '../../core/confirm.service';
import { formatDate, todayIso } from '../../core/date-utils';
import { Project, TaskItem, UserSummary } from '../../core/models';
import { projectTimeline } from '../../core/project-timeline';
import { ProjectService } from '../../core/project.service';
import { changeTaskStatus } from '../../core/task-actions';
import { TaskService } from '../../core/task.service';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../shared/icon';
import { StatusBadge } from '../../shared/status-badge';
import { StatusChange, TaskTable } from '../../shared/task-table';
import { TaskForm } from '../tasks/task-form';
import { ProjectForm } from './project-form';

@Component({
  selector: 'app-project-detail',
  imports: [RouterLink, ReactiveFormsModule, Icon, StatusBadge, TaskTable, TaskForm, ProjectForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-detail.html',
  styleUrl: './project-detail.scss',
})
export class ProjectDetail {
  private readonly projectsApi = inject(ProjectService);
  private readonly tasksApi = inject(TaskService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);

  /** Bound from the :id route parameter. */
  readonly id = input.required<string>();

  private readonly today = todayIso();

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly project = signal<Project | null>(null);
  protected readonly tasks = signal<TaskItem[]>([]);
  protected readonly members = signal<UserSummary[] | null>(null);
  protected readonly membersError = signal<string | null>(null);
  protected readonly memberBusy = signal(false);
  protected readonly newMember = new FormControl<number | null>(null, [Validators.required, Validators.min(1)]);

  protected readonly tab = signal<'tasks' | 'members'>('tasks');
  protected readonly editingTask = signal<TaskItem | null>(null);
  protected readonly creatingTask = signal(false);
  protected readonly editingProject = signal(false);

  protected readonly timeline = computed(() => {
    const p = this.project();
    return p ? projectTimeline(p, this.today) : null;
  });
  protected readonly range = computed(() => {
    const p = this.project();
    return p ? `${formatDate(p.startDate)} to ${formatDate(p.dueDate)}` : '';
  });
  protected readonly done = computed(() => this.tasks().filter((t) => t.status === 'Completed').length);
  protected readonly donePct = computed(() =>
    this.tasks().length ? (this.done() / this.tasks().length) * 100 : 0,
  );
  protected readonly projectList = computed(() => {
    const p = this.project();
    return p ? [p] : [];
  });

  constructor() {
    effect(() => {
      const id = Number(this.id());
      untracked(() => {
        this.tab.set('tasks');
        this.members.set(null);
        this.load(id);
      });
    });
  }

  protected reload(): void {
    this.load(Number(this.id()));
  }

  private load(id: number): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({ project: this.projectsApi.get(id), tasks: this.tasksApi.forProject(id) }).subscribe({
      next: ({ project, tasks }) => {
        this.project.set(project);
        this.tasks.set(tasks);
        this.loading.set(false);
        if (this.auth.isAdmin()) this.loadMembers(id);
      },
      error: (e: unknown) => {
        this.project.set(null);
        this.error.set(errorText(e));
        this.loading.set(false);
      },
    });
  }

  // --- Tasks ---------------------------------------------------------------------------------

  protected onStatus(change: StatusChange): void {
    changeTaskStatus(this.tasksApi, this.toast, this.tasks, change.task, change.status);
  }

  protected onTaskSaved(kind: 'created' | 'updated'): void {
    this.creatingTask.set(false);
    this.editingTask.set(null);
    this.toast.success(kind === 'created' ? 'Task created' : 'Task saved');
    this.reload();
  }

  protected onTaskDeleted(): void {
    this.editingTask.set(null);
    this.toast.success('Task deleted');
    this.reload();
  }

  // --- Project -------------------------------------------------------------------------------

  protected onProjectSaved(): void {
    this.editingProject.set(false);
    this.toast.success('Project saved');
    this.reload();
  }

  protected async deleteProject(): Promise<void> {
    const p = this.project();
    if (!p) return;
    const ok = await this.confirm.ask({
      title: 'Delete this project?',
      message: `“${p.title}” will be permanently removed.`,
      confirmLabel: 'Delete project',
      danger: true,
    });
    if (!ok) return;

    this.projectsApi.delete(p.id).subscribe({
      next: () => {
        this.toast.success('Project deleted');
        void this.router.navigate(['/projects']);
      },
      error: (e: unknown) => this.toast.error(errorText(e)),
    });
  }

  // --- Members (admin) -----------------------------------------------------------------------

  private loadMembers(id: number): void {
    this.projectsApi.withUsers(id).subscribe({
      next: (res) => this.members.set(res.users ?? []),
      error: (e: unknown) => {
        this.members.set([]);
        this.membersError.set(errorText(e));
      },
    });
  }

  protected addMember(): void {
    const p = this.project();
    if (!p || this.newMember.invalid || this.memberBusy()) {
      this.newMember.markAsTouched();
      return;
    }
    this.membersError.set(null);
    this.memberBusy.set(true);
    this.projectsApi.addUser(p.id, Number(this.newMember.value)).subscribe({
      next: () => {
        this.newMember.reset();
        this.memberBusy.set(false);
        this.toast.success('Member added');
        this.loadMembers(p.id);
      },
      error: (e: unknown) => {
        this.membersError.set(errorText(e));
        this.memberBusy.set(false);
      },
    });
  }

  protected async removeMember(user: UserSummary): Promise<void> {
    const p = this.project();
    if (!p) return;
    const ok = await this.confirm.ask({
      title: 'Remove this member?',
      message: `${user.name} will no longer be on “${p.title}”.`,
      confirmLabel: 'Remove',
      danger: true,
    });
    if (!ok) return;

    this.memberBusy.set(true);
    this.projectsApi.removeUser(p.id, user.id).subscribe({
      next: () => {
        this.memberBusy.set(false);
        this.toast.success('Member removed');
        this.loadMembers(p.id);
      },
      error: (e: unknown) => {
        this.memberBusy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
