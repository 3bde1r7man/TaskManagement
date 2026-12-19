import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { ToastService } from '../core/toast.service';
import { Icon } from './icon';

/**
 * Lives in the browser's top layer (popover) so toasts stay visible above open dialogs.
 * Re-showing the popover when a toast arrives moves it above any dialog opened since.
 */
@Component({
  selector: 'app-toast-host',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #host class="toasts" popover="manual" role="region" aria-label="Notifications" aria-live="polite">
      @for (t of toasts.toasts(); track t.id) {
        <div class="toast" [class.error]="t.kind === 'error'" [attr.role]="t.kind === 'error' ? 'alert' : 'status'">
          <span class="msg">{{ t.text }}</span>
          <button type="button" class="icon-btn" aria-label="Dismiss" (click)="toasts.dismiss(t.id)">
            <app-icon name="x" />
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toasts {
      position: fixed;
      inset: auto 1rem 1rem auto;
      margin: 0;
      padding: 0;
      border: 0;
      background: transparent;
      overflow: visible;
      display: none;
      flex-direction: column;
      gap: 0.5rem;
      width: min(24rem, calc(100vw - 2rem));
    }
    .toasts:popover-open {
      display: flex;
    }
    .toast {
      display: flex;
      align-items: flex-start;
      gap: 0.5rem;
      padding: 0.65rem 0.5rem 0.65rem 0.9rem;
      border-radius: var(--r-md);
      background: var(--ink);
      color: var(--paper);
      font-size: 0.875rem;
      box-shadow: var(--shadow-pop);
    }
    .toast.error {
      background: var(--danger);
      color: #fff;
    }
    .msg {
      flex: 1;
      padding-top: 0.2rem;
    }
    .toast .icon-btn {
      width: 1.6rem;
      height: 1.6rem;
      color: inherit;
      opacity: 0.8;
    }
    .toast .icon-btn:hover {
      background: rgb(255 255 255 / 0.15);
      color: inherit;
      opacity: 1;
    }
    @media (max-width: 640px) {
      .toasts {
        inset: auto 0.75rem 0.75rem 0.75rem;
        width: auto;
      }
    }
  `,
})
export class ToastHost {
  protected readonly toasts = inject(ToastService);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');

  constructor() {
    effect(() => {
      const count = this.toasts.toasts().length;
      const el = this.host().nativeElement;
      if (typeof el.showPopover !== 'function') return;
      if (el.matches(':popover-open')) el.hidePopover();
      if (count > 0) el.showPopover();
    });
  }
}
