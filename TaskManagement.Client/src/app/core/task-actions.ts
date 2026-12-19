import { WritableSignal } from '@angular/core';
import { errorText } from './api-utils';
import { TaskItem, TaskStatus } from './models';
import { TaskService } from './task.service';
import { ToastService } from './toast.service';

/**
 * Optimistically moves a task to a new status in `list`, then tells the API. If the request
 * fails the change is rolled back and an error toast is shown.
 */
export function changeTaskStatus(
  api: TaskService,
  toast: ToastService,
  list: WritableSignal<TaskItem[]>,
  task: TaskItem,
  status: TaskStatus,
): void {
  const previous = task.status;
  const set = (value: TaskStatus) =>
    list.update((items) => items.map((t) => (t.id === task.id ? { ...t, status: value } : t)));

  set(status);
  api.changeStatus(task.id, status).subscribe({
    error: (e: unknown) => {
      set(previous);
      toast.error(errorText(e));
    },
  });
}
