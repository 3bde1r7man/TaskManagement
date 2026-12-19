import { describe, expect, it } from 'vitest';
import { projectTimeline } from './project-timeline';
import { dueInfo, isOpen } from './status';

const TODAY = '2026-12-19';

describe('dueInfo', () => {
  it('flags open tasks past their due date as late', () => {
    expect(dueInfo({ dueDate: '2026-12-16', status: 'InProgress' }, TODAY)).toMatchObject({ kind: 'late', text: '3 days late' });
    expect(dueInfo({ dueDate: '2026-12-18', status: 'Pending' }, TODAY).text).toBe('1 day late');
  });

  it('never calls finished or cancelled tasks late', () => {
    expect(dueInfo({ dueDate: '2026-01-01', status: 'Completed' }, TODAY).kind).toBe('closed');
    expect(dueInfo({ dueDate: '2026-01-01', status: 'Cancelled' }, TODAY).kind).toBe('closed');
  });

  it('describes today, tomorrow and later', () => {
    expect(dueInfo({ dueDate: TODAY, status: 'Pending' }, TODAY)).toMatchObject({ kind: 'today', text: 'Due today' });
    expect(dueInfo({ dueDate: '2026-12-20', status: 'Pending' }, TODAY).text).toBe('Due tomorrow');
    expect(dueInfo({ dueDate: '2026-12-30', status: 'Pending' }, TODAY).kind).toBe('later');
  });

  it('isOpen excludes Completed and Cancelled only', () => {
    expect(['Pending', 'InProgress', 'OnHold', 'Overdue'].every((s) => isOpen(s as never))).toBe(true);
    expect(isOpen('Completed') || isOpen('Cancelled')).toBe(false);
  });
});

describe('projectTimeline', () => {
  const p = { startDate: '2026-12-09', dueDate: '2026-12-29' };

  it('reports progress through an active schedule', () => {
    const t = projectTimeline({ ...p, status: 'InProgress' }, TODAY);
    expect(t.kind).toBe('active');
    expect(Math.round(t.pct)).toBe(50);
    expect(t.text).toBe('10 days left');
  });

  it('marks overdue projects', () => {
    expect(projectTimeline({ ...p, status: 'InProgress' }, '2027-01-02')).toMatchObject({ kind: 'late', pct: 100, text: '4 days past due' });
  });

  it('shows upcoming projects as not started and finished ones as closed', () => {
    expect(projectTimeline({ ...p, status: 'NotStarted' }, '2026-12-01')).toMatchObject({ kind: 'upcoming', pct: 0 });
    expect(projectTimeline({ ...p, status: 'Completed' }, '2027-06-01')).toMatchObject({ kind: 'closed', pct: 100 });
  });

  it('does not divide by zero for single-day projects', () => {
    expect(Number.isFinite(projectTimeline({ startDate: TODAY, dueDate: TODAY, status: 'InProgress' }, TODAY).pct)).toBe(true);
  });
});
