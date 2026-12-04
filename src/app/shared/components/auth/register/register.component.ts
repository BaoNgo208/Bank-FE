import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { finalize, interval, Subscription, take } from 'rxjs';
import { OtpPurpose, OtpRequest, SignupRequest } from '../../../../core/auth/auth.request';
import { AuthService } from '../../../../core/auth/auth.service';
import { OtpService } from '../../../../core/auth/otp.service';
import { passwordMatchValidator } from '../../../validators/password-match.validator';

@Component({
  selector: 'app-register-component',
  imports: [ReactiveFormsModule],
  templateUrl: './register.component.html',
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private authService = inject(AuthService);
  private otpService = inject(OtpService);
  private toast = inject(ToastrService);
  private destroyRef = inject(DestroyRef);
  private countdown?: Subscription;

  showPassword = signal(false);
  showConfirmPassword = signal(false);
  requestingOtp = signal(false);
  submitting = signal(false);
  resendIn = signal(0);
  sentTo = signal('');

  // The patterns match the backend rules, so mistakes show before submitting.
  registerForm = this.fb.nonNullable.group(
    {
      username: [
        '',
        [
          Validators.required,
          Validators.pattern(
            /^(?:[0-9]{9,11}|[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+|[A-Za-z0-9_]{6,30})$/,
          ),
        ],
      ],
      email: ['', [Validators.required, Validators.email]],
      password: [
        '',
        [Validators.required, Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).{6,100}$/)],
      ],
      confirmPassword: ['', Validators.required],
      otp: ['', Validators.required],
    },
    {
      validators: passwordMatchValidator,
    },
  );

  isInvalid(name: keyof typeof this.registerForm.controls): boolean {
    const control = this.registerForm.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  passwordMismatch(): boolean {
    return (
      this.registerForm.hasError('passwordMismatch') &&
      this.registerForm.controls.confirmPassword.touched
    );
  }

  onSubmit() {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      this.toast.error('Please check the highlighted fields');
      return;
    }
    if (this.submitting()) return;

    const data: SignupRequest = this.registerForm.getRawValue();

    this.submitting.set(true);
    this.authService
      .signup(data)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          this.router.navigate(['/auth/login']);
          this.toast.success('Account created successfully');
        },
        error: (err) => {
          this.toast.error(err?.error?.message || 'Registration failed');
        },
      });
  }

  sendOtp() {
    const email = this.registerForm.controls.email;
    if (email.invalid) {
      email.markAsTouched();
      this.toast.error('Please enter a valid email first');
      return;
    }
    if (this.requestingOtp() || this.resendIn() > 0) return;

    const request: OtpRequest = {
      email: email.value,
      purpose: OtpPurpose.SIGNUP,
    };

    this.requestingOtp.set(true);
    this.otpService
      .requestOtp(request)
      .pipe(
        finalize(() => this.requestingOtp.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (res) => {
          this.sentTo.set(res.data?.masked_recipient ?? email.value);
          this.startCountdown(res.data?.cooldown_seconds ?? 0);
          this.toast.success('A verification code has been sent to your email');
        },
        error: (err) => {
          this.toast.error(err?.error?.message || 'Failed to send the code');
        },
      });
  }

  private startCountdown(seconds: number) {
    this.countdown?.unsubscribe();
    this.resendIn.set(seconds);
    if (seconds <= 0) return;
    this.countdown = interval(1000)
      .pipe(take(seconds), takeUntilDestroyed(this.destroyRef))
      .subscribe((tick) => this.resendIn.set(seconds - tick - 1));
  }

  redirectToLogin() {
    this.router.navigate(['/auth/login']);
  }
}
