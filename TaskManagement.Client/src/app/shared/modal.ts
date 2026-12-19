import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { Icon } from './icon';

let nextId = 0;

/**
 * Dialog shell built on the native <dialog> element, which gives us focus trapping, Esc to
 * close, and inert background for free. Render it conditionally with @if; it opens itself.
 *
 *   <app-modal title="Edit task" (closed)="close()">
 *     <form id="f">…</form>
 *     <div modal-actions><button type="submit" form="f">Save</button></div>
 *   </app-modal>
 */
@Component({
  selector: 'app-modal',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dlg
      class="modal"
      [class.wide]="size() === 'wide'"
      [class.narrow]="size() === 'narrow'"
      [attr.aria-labelledby]="titleId"
      (cancel)="$event.preventDefault(); requestClose()"
      (mousedown)="onBackdrop($event)"
    >
      <div class="modal-panel">
        <header class="modal-head">
          <h2 [id]="titleId">{{ title() }}</h2>
          <button type="button" class="icon-btn" aria-label="Close" (click)="requestClose()">
            <app-icon name="x" />
          </button>
        </header>
        <div class="modal-body"><ng-content /></div>
        <footer class="modal-foot"><ng-content select="[modal-actions]" /></footer>
      </div>
    </dialog>
  `,
})
export class Modal {
  readonly title = input.required<string>();
  readonly size = input<'narrow' | 'normal' | 'wide'>('normal');
  /** When true, Esc / backdrop / close button do nothing (e.g. while saving). */
  readonly locked = input(false);
  readonly closed = output<void>();

  protected readonly titleId = `modal-title-${nextId++}`;
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

  constructor() {
    // Return focus to whatever opened the dialog once it goes away.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    inject(DestroyRef).onDestroy(() => opener?.isConnected && opener.focus());

    afterNextRender(() => {
      const el = this.dlg().nativeElement;
      if (!el.open) el.showModal();
    });
  }

  protected requestClose(): void {
    if (!this.locked()) this.closed.emit();
  }

  protected onBackdrop(event: MouseEvent): void {
    // Clicks on the ::backdrop pseudo-element report the <dialog> itself as the target.
    if (event.target === this.dlg().nativeElement) this.requestClose();
  }
}
