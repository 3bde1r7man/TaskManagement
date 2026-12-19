import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiError, parseApiError } from '../../core/api-utils';
import { AuthService } from '../../core/auth.service';
import { RegisterRequest, Role } from '../../core/models';

/** Matches the rules configured on ASP.NET Identity in Program.cs. */
function strongPassword(control: AbstractControl<string>): ValidationErrors | null {
  const v = control.value ?? '';
  if (!v) return null; // `required` reports empty values
  const ok = v.length >= 6 && /\d/.test(v) && /[a-z]/.test(v) && /[A-Z]/.test(v) && /[^A-Za-z0-9]/.test(v);
  return ok ? null : { weak: true };
}

type Field = 'firstName' | 'lastName' | 'email' | 'phoneNumber' | 'password';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './register.html',
  styleUrl: './auth.scss',
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    // Same pattern as the API: 11 digits, Egyptian mobile prefixes 010, 011, 012, 015.
    phoneNumber: ['', [Validators.required, Validators.pattern(/^01([0-2]|5)\d{8}$/)]],
    password: ['', [Validators.required, strongPassword]],
    role: ['User' as Role, Validators.required],
  });

  protected readonly busy = signal(false);
  protected readonly submitted = signal(false);
  protected readonly error = signal<ApiError | null>(null);

  protected invalid(name: Field): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  protected submit(): void {
    this.submitted.set(true);
    this.error.set(null);
    if (this.form.invalid || this.busy()) return;

    this.busy.set(true);
    const request: RegisterRequest = this.form.getRawValue();
    this.auth.register(request).subscribe({
      next: () => void this.router.navigateByUrl('/dashboard'),
      error: (e: unknown) => {
        this.error.set(parseApiError(e));
        this.busy.set(false);
      },
    });
  }
}
