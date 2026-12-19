import { diffDays, formatDate } from './date-utils';
import { Project } from './models';

export interface Timeline {
  /** How far through its schedule the project is, 0 to 100. */
  pct: number;
  text: string;
  kind: 'upcoming' | 'active' | 'late' | 'closed';
}

/** Where a project sits against its start and due dates, for the progress bar and caption. */
export function projectTimeline(
  p: Pick<Project, 'startDate' | 'dueDate' | 'status'>,
  today: string,
): Timeline {
  const total = Math.max(diffDays(p.startDate, p.dueDate), 1);
  const elapsed = diffDays(p.startDate, today);
  const pct = Math.min(100, Math.max(0, (elapsed / total) * 100));

  if (p.status === 'Completed') return { pct: 100, text: 'Finished', kind: 'closed' };
  if (p.status === 'Cancelled') return { pct, text: 'Cancelled', kind: 'closed' };

  if (elapsed < 0) return { pct: 0, text: `Starts ${formatDate(p.startDate)}`, kind: 'upcoming' };

  const left = diffDays(today, p.dueDate);
  if (left < 0) {
    const n = -left;
    return { pct: 100, text: n === 1 ? '1 day past due' : `${n} days past due`, kind: 'late' };
  }
  if (left === 0) return { pct, text: 'Due today', kind: 'active' };
  return { pct, text: left === 1 ? '1 day left' : `${left} days left`, kind: 'active' };
}
