import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { formatDate, todayIso } from '../core/date-utils';
import { TASK_STATUSES, TaskItem, TaskStatus } from '../core/models';
import { TASK_STATUS_META, dueInfo } from '../core/status';
import { StatusIcon } from './status-badge';

export interface StatusChange {
  task: TaskItem;
  status: TaskStatus;
}

/** A ruled list of tasks: quick-complete toggle, title, due date, and an inline status picker. */
@Component({
  selector: 'app-task-table',
  imports: [StatusIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="rows">
      @for (r of rows(); track r.task.id) {
        <li class="task" [class.closed]="r.due.kind === 'closed'">
          <button
            type="button"
            class="check"
            [class]="'check tone-' + r.tone"
            [attr.aria-label]="(r.task.status === 'Completed' ? 'Reopen ' : 'Complete ') + r.task.title"
            (click)="toggle(r.task)"
          >
            <app-status-icon [icon]="r.icon" />
          </button>

          <button type="button" class="title" (click)="open.emit(r.task)">
            <span class="t">{{ r.task.title }}</span>
            @if (r.task.description) {
              <span class="d">{{ r.task.description }}</span>
            }
          </button>

          <span class="due" [class]="'due due-' + r.due.kind">
            <span class="date tnum">{{ r.dueLabel }}</span>
            @if (r.due.text) {
              <small>{{ r.due.text }}</small>
            }
          </span>

          <label class="status">
            <span class="visually-hidden">Status of {{ r.task.title }}</span>
            <select class="input" (change)="onSelect(r.task, $event)">
              @for (s of statuses; track s) {
                <option [value]="s" [selected]="s === r.task.status">{{ meta[s].label }}</option>
              }
            </select>
          </label>
        </li>
      }
    </ul>
  `,
  styleUrl: './task-table.scss',
})
export class TaskTable {
  readonly tasks = input.required<TaskItem[]>();
  readonly open = output<TaskItem>();
  readonly statusChange = output<StatusChange>();

  protected readonly statuses = TASK_STATUSES;
  protected readonly meta = TASK_STATUS_META;

  protected readonly rows = computed(() => {
    const today = todayIso();
    return this.tasks().map((task) => ({
      task,
      due: dueInfo(task, today),
      dueLabel: formatDate(task.dueDate),
      tone: TASK_STATUS_META[task.status]?.tone ?? 'neutral',
      icon: TASK_STATUS_META[task.status]?.icon ?? 'pending',
    }));
  });

  protected toggle(task: TaskItem): void {
    this.statusChange.emit({ task, status: task.status === 'Completed' ? 'Pending' : 'Completed' });
  }

  protected onSelect(task: TaskItem, event: Event): void {
    const status = (event.target as HTMLSelectElement).value as TaskStatus;
    if (status !== task.status) this.statusChange.emit({ task, status });
  }
}
