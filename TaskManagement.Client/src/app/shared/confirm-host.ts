import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ConfirmService } from '../core/confirm.service';
import { Modal } from './modal';

@Component({
  selector: 'app-confirm-host',
  imports: [Modal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (confirm.request(); as req) {
      <app-modal [title]="req.title" size="narrow" (closed)="confirm.answer(false)">
        <p class="message">{{ req.message }}</p>
        <div modal-actions>
          <button type="button" class="btn btn-secondary" (click)="confirm.answer(false)">Cancel</button>
          <button
            type="button"
            class="btn"
            [class.btn-danger]="req.danger"
            [class.btn-primary]="!req.danger"
            (click)="confirm.answer(true)"
          >
            {{ req.confirmLabel }}
          </button>
        </div>
      </app-modal>
    }
  `,
  styles: `
    .message {
      color: var(--ink-2);
      line-height: 1.5;
    }
  `,
})
export class ConfirmHost {
  protected readonly confirm = inject(ConfirmService);
}
