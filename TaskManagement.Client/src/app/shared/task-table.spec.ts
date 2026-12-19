import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TaskItem } from '../core/models';
import { TaskTable } from './task-table';

const task: TaskItem = {
  id: 1,
  title: 'Write report',
  description: null,
  startDate: '2026-12-01',
  dueDate: '2026-12-31',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  status: 'Pending',
};

function render(canChangeStatus?: boolean) {
  const fixture = TestBed.createComponent(TaskTable);
  fixture.componentRef.setInput('tasks', [task]);
  if (canChangeStatus !== undefined) fixture.componentRef.setInput('canChangeStatus', canChangeStatus);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('TaskTable status permissions', () => {
  it('gives admins the quick-complete toggle and the status picker', () => {
    const el = render(true);
    expect(el.querySelector('button.check')).not.toBeNull();
    expect(el.querySelector('select')).not.toBeNull();
  });

  it('is read-only by default: no toggle, no picker', () => {
    const el = render();
    expect(el.querySelector('button.check')).toBeNull();
    expect(el.querySelector('select')).toBeNull();
    expect(el.textContent).toContain('Write report');
  });
});
