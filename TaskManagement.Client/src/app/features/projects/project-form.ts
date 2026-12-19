import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ApiError, parseApiError } from '../../core/api-utils';
import { todayIso } from '../../core/date-utils';
import { PROJECT_STATUSES, Project, ProjectStatus } from '../../core/models';
import { ProjectService } from '../../core/project.service';
import { PROJECT_STATUS_META } from '../../core/status';
import { Modal } from '../../shared/modal';

function dateOrder(group: AbstractControl): ValidationErrors | null {
  const start = group.get('startDate')?.value as string;
  const due = group.get('dueDate')?.value as string;
  return start && due && start > due ? { dateOrder: true } : null;
}

/** Create / edit dialog for a project (Admin only). */
@Component({
  selector: 'app-project-form',
  imports: [ReactiveFormsModule, Modal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-modal [title]="isEdit() ? 'Edit project' : 'New project'" [locked]="busy()" (closed)="closed.emit()">
      <form id="project-form" class="form-grid" [formGroup]="form" (ngSubmit)="save()" novalidate>
        @if (error(); as err) {
          <div class="banner error span-2" role="alert">
            <div>
              {{ err.message }}
              @if (err.details.length) {
                <ul>
                  @for (d of err.details; track d) {
                    <li>{{ d }}</li>
                  }
                </ul>
              }
            </div>
          </div>
        }

        <div class="field span-2">
          <label for="pf-title">Title</label>
          <input id="pf-title" class="input" formControlName="title" maxlength="100"
            [class.invalid]="invalid('title')" [attr.aria-invalid]="invalid('title')" />
          @if (invalid('title')) {
            <span class="field-error">Give the project a title (100 characters at most).</span>
          }
        </div>

        <div class="field span-2">
          <label for="pf-desc">Description <span class="optional">(optional)</span></label>
          <textarea id="pf-desc" class="input" formControlName="description"></textarea>
        </div>

        <div class="field">
          <label for="pf-start">Start date</label>
          <input id="pf-start" class="input" type="date" formControlName="startDate"
            [class.invalid]="invalid('startDate')" [attr.aria-invalid]="invalid('startDate')" />
          @if (invalid('startDate')) {
            <span class="field-error">Pick a start date.</span>
          }
        </div>

        <div class="field">
          <label for="pf-due">Due date</label>
          <input id="pf-due" class="input" type="date" formControlName="dueDate"
            [class.invalid]="invalid('dueDate') || orderError()" [attr.aria-invalid]="invalid('dueDate') || orderError()" />
          @if (invalid('dueDate')) {
            <span class="field-error">Pick a due date.</span>
          } @else if (orderError()) {
            <span class="field-error">Due date can’t be before the start date.</span>
          }
        </div>

        <div class="field span-2">
          <label for="pf-status">Status</label>
          <select id="pf-status" class="input" formControlName="status">
            @for (s of statuses; track s) {
              <option [value]="s">{{ statusLabel(s) }}</option>
            }
          </select>
        </div>
      </form>

      <div modal-actions>
        <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="closed.emit()">Cancel</button>
        <button type="submit" form="project-form" class="btn btn-primary" [disabled]="busy()">
          @if (busy()) {
            <span class="spinner" aria-hidden="true"></span>
          }
          {{ isEdit() ? 'Save changes' : 'Create project' }}
        </button>
      </div>
    </app-modal>
  `,
})
export class ProjectForm implements OnInit {
  private readonly projects = inject(ProjectService);
  private readonly fb = inject(FormBuilder);

  /** The project being edited, or null to create one. */
  readonly project = input<Project | null>(null);
  readonly saved = output<'created' | 'updated'>();
  readonly closed = output<void>();

  protected readonly statuses = PROJECT_STATUSES;
  protected readonly statusLabel = (s: ProjectStatus) => PROJECT_STATUS_META[s].label;
  protected readonly isEdit = computed(() => this.project() !== null);

  protected readonly form = this.fb.nonNullable.group(
    {
      title: ['', [Validators.required, Validators.maxLength(100)]],
      description: [''],
      startDate: [todayIso(), Validators.required],
      dueDate: ['', Validators.required],
      status: ['NotStarted' as ProjectStatus],
    },
    { validators: dateOrder },
  );

  protected readonly busy = signal(false);
  protected readonly submitted = signal(false);
  protected readonly error = signal<ApiError | null>(null);

  ngOnInit(): void {
    const p = this.project();
    if (p) {
      this.form.patchValue({
        title: p.title,
        description: p.description ?? '',
        startDate: p.startDate.slice(0, 10),
        dueDate: p.dueDate.slice(0, 10),
        status: p.status,
      });
    }
  }

  protected invalid(name: 'title' | 'startDate' | 'dueDate'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  protected orderError(): boolean {
    return this.form.hasError('dateOrder') && (this.form.controls.dueDate.touched || this.submitted());
  }

  protected save(): void {
    this.submitted.set(true);
    this.error.set(null);
    if (this.form.invalid || this.busy()) return;

    const v = this.form.getRawValue();
    const existing = this.project();
    const body = {
      title: v.title.trim(),
      description: existing ? v.description.trim() : v.description.trim() || null,
      startDate: v.startDate,
      dueDate: v.dueDate,
      status: v.status,
    };

    this.busy.set(true);
    const request$ = existing
      ? this.projects.update({ id: existing.id, ...body })
      : this.projects.create({ ...body, description: body.description || null });

    request$.subscribe({
      next: () => this.saved.emit(existing ? 'updated' : 'created'),
      error: (e: unknown) => {
        this.error.set(parseApiError(e));
        this.busy.set(false);
      },
    });
  }
}
