import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { errorText } from '../core/api-utils';
import { UserService } from '../core/user.service';

let nextId = 0;

/**
 * Pick a person from the user list (GET /User, admin only) instead of typing a numeric ID.
 * People in `exclude` (already a member / assignee) are left out. Emits the chosen user's id.
 */
@Component({
  selector: 'app-user-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loadError(); as msg) {
      <p class="field-error" role="alert">
        {{ msg }}
        <button type="button" class="link-btn" (click)="load()">Try again</button>
      </p>
    } @else if (!loaded()) {
      <p class="muted"><span class="spinner" aria-hidden="true"></span> Loading people…</p>
    } @else if (options().length === 0) {
      <p class="muted">{{ emptyText() }}</p>
    } @else {
      <div class="picker">
        <div class="field">
          <label [for]="id" [class.visually-hidden]="hideLabel()">{{ label() }}</label>
          <select [id]="id" class="input" (change)="selected.set(+$any($event.target).value)">
            <option value="0" [selected]="selected() === 0">Choose a person…</option>
            @for (u of options(); track u.id) {
              <option [value]="u.id" [selected]="selected() === u.id">{{ u.name }} ({{ u.email }})</option>
            }
          </select>
        </div>
        <button type="button" class="btn btn-secondary" [disabled]="busy() || selected() === 0" (click)="add()">
          {{ actionLabel() }}
        </button>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .picker {
      display: flex;
      align-items: flex-end;
      gap: 0.5rem;
    }
    .picker .field {
      flex: 1;
      min-width: 0;
    }
    .muted {
      margin: 0;
      color: var(--ink-2);
      font-size: 0.875rem;
    }
  `,
})
export class UserPicker implements OnInit {
  private readonly api = inject(UserService);

  readonly label = input('Add a person');
  readonly actionLabel = input('Add');
  readonly hideLabel = input(false);
  readonly emptyText = input('Everyone is already added.');
  /** User ids to leave out of the list. */
  readonly exclude = input<number[]>([]);
  readonly busy = input(false);

  readonly picked = output<number>();

  protected readonly id = `user-picker-${nextId++}`;
  protected readonly selected = signal(0);
  protected readonly loadError = signal<string | null>(null);
  protected readonly loaded = computed(() => this.api.users() !== null);
  protected readonly options = computed(() => {
    const skip = new Set(this.exclude());
    return (this.api.users() ?? []).filter((u) => !skip.has(u.id));
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loadError.set(null);
    this.api.list().subscribe({ error: (e: unknown) => this.loadError.set(errorText(e)) });
  }

  protected add(): void {
    const id = this.selected();
    if (id === 0) return;
    this.selected.set(0);
    this.picked.emit(id);
  }
}
