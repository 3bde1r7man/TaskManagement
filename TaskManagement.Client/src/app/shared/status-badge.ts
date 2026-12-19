import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PROJECT_STATUS_META, StatusIconKey, StatusMeta, TASK_STATUS_META } from '../core/status';
import { ProjectStatus, TaskStatus } from '../core/models';

/** Small 16px glyph whose shape (not just colour) distinguishes each status. */
@Component({
  selector: 'app-status-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 16 16" aria-hidden="true">
      @switch (icon()) {
        @case ('pending') {
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2.6 2.4" />
        }
        @case ('progress') {
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.6" />
          <path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor" />
        }
        @case ('done') {
          <circle cx="8" cy="8" r="7" fill="currentColor" />
          <path d="m5 8.2 2 2 4-4.4" fill="none" stroke="var(--tone-soft, #fff)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
        }
        @case ('hold') {
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.6" />
          <path d="M6.4 5.9v4.2M9.6 5.9v4.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
        }
        @case ('cancelled') {
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.6" />
          <path d="m5.6 10.4 4.8-4.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
        }
        @case ('overdue') {
          <circle cx="8" cy="8" r="7" fill="currentColor" />
          <path d="M8 4.5v4" stroke="var(--tone-soft, #fff)" stroke-width="1.7" stroke-linecap="round" />
          <circle cx="8" cy="11.1" r="0.95" fill="var(--tone-soft, #fff)" />
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      width: 1em;
      height: 1em;
      flex: none;
    }
    svg {
      width: 100%;
      height: 100%;
    }
  `,
})
export class StatusIcon {
  readonly icon = input.required<StatusIconKey>();
}

@Component({
  selector: 'app-status-badge',
  imports: [StatusIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge" [class]="'tone-' + meta().tone">
    <app-status-icon [icon]="meta().icon" />
    {{ meta().label }}
  </span>`,
  styles: `
    :host {
      display: inline-flex;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.15rem 0.5rem 0.15rem 0.4rem;
      border-radius: 5px;
      background: var(--tone-soft);
      color: var(--tone);
      font-size: 0.8125rem;
      font-weight: 600;
      line-height: 1.4;
      white-space: nowrap;
    }
    .badge app-status-icon {
      font-size: 0.95rem;
    }
  `,
})
export class StatusBadge {
  readonly status = input.required<TaskStatus | ProjectStatus>();
  readonly kind = input<'task' | 'project'>('task');

  protected readonly meta = computed<StatusMeta>(() => {
    const s = this.status();
    const table = (this.kind() === 'task' ? TASK_STATUS_META : PROJECT_STATUS_META) as Record<
      string,
      StatusMeta
    >;
    return table[s] ?? { label: s, tone: 'neutral', icon: 'pending' };
  });
}
