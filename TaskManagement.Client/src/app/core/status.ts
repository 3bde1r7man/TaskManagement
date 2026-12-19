import { diffDays } from './date-utils';
import { ProjectStatus, TaskItem, TaskStatus } from './models';

export type Tone = 'neutral' | 'info' | 'success' | 'warn' | 'muted' | 'danger';
export type StatusIconKey = 'pending' | 'progress' | 'done' | 'hold' | 'cancelled' | 'overdue';

export interface StatusMeta {
  label: string;
  tone: Tone;
  icon: StatusIconKey;
}

export const TASK_STATUS_META: Record<TaskStatus, StatusMeta> = {
  Pending: { label: 'Pending', tone: 'neutral', icon: 'pending' },
  InProgress: { label: 'In progress', tone: 'info', icon: 'progress' },
  Completed: { label: 'Completed', tone: 'success', icon: 'done' },
  OnHold: { label: 'On hold', tone: 'warn', icon: 'hold' },
  Cancelled: { label: 'Cancelled', tone: 'muted', icon: 'cancelled' },
  Overdue: { label: 'Overdue', tone: 'danger', icon: 'overdue' },
};

export const PROJECT_STATUS_META: Record<ProjectStatus, StatusMeta> = {
  NotStarted: { label: 'Not started', tone: 'neutral', icon: 'pending' },
  InProgress: { label: 'In progress', tone: 'info', icon: 'progress' },
  Completed: { label: 'Completed', tone: 'success', icon: 'done' },
  OnHold: { label: 'On hold', tone: 'warn', icon: 'hold' },
  Cancelled: { label: 'Cancelled', tone: 'muted', icon: 'cancelled' },
};

/** A task that still needs doing (not finished or abandoned). */
export function isOpen(status: TaskStatus): boolean {
  return status !== 'Completed' && status !== 'Cancelled';
}

export interface DueInfo {
  kind: 'late' | 'today' | 'soon' | 'later' | 'closed';
  /** Days until due (negative when late). */
  days: number;
  text: string;
}

/** Human description of where a task sits relative to today. */
export function dueInfo(task: Pick<TaskItem, 'dueDate' | 'status'>, today: string): DueInfo {
  const days = diffDays(today, task.dueDate);
  if (!isOpen(task.status)) return { kind: 'closed', days, text: '' };
  if (days < 0) {
    const n = -days;
    return { kind: 'late', days, text: n === 1 ? '1 day late' : `${n} days late` };
  }
  if (days === 0) return { kind: 'today', days, text: 'Due today' };
  if (days === 1) return { kind: 'soon', days, text: 'Due tomorrow' };
  if (days <= 7) return { kind: 'soon', days, text: `Due in ${days} days` };
  return { kind: 'later', days, text: `Due in ${days} days` };
}
