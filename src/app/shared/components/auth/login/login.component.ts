import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, interval, Subscription, take } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { FormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { UserSigninRequest } from '../../../../core/auth/auth.request';
import { AuthStore } from '../../../../core/auth/auth.store';
import { ToastrService } from 'ngx-toastr';

@Component({
  selector: 'app-login-component',
  imports: [FormsModule, ReactiveFormsModule],
  templateUrl: './login.component.html',
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private authService = inject(AuthService);
  private authStore = inject(AuthStore);
  private toast = inject(ToastrService);
  private destroyRef = inject(DestroyRef);
  private countdown?: Subscription;

  showPassword = signal(false);
  requestingOtp = signal(false);
  submitting = signal(false);
  resendIn = signal(0);
  sentTo = signal('');

  loginForm = this.fb.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    otp: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  requestOtp() {
    const { username, password } = this.loginForm.controls;
    if (username.invalid || password.invalid) {
      this.toast.error('Please enter your username and password first');
      return;
    }
    if (this.requestingOtp() || this.resendIn() > 0) return;

    this.requestingOtp.set(true);
    this.authService
      .requestLoginOtp({ username: username.value!.trim(), password: password.value! })
      .pipe(
        finalize(() => this.requestingOtp.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (res) => {
          this.sentTo.set(res.data.masked_recipient);
          this.startCountdown(res.data.cooldown_seconds);
          this.toast.success('A verification code has been sent to your email');
        },
        error: (err) => {
          this.toast.error(err?.error?.message || 'Failed to send the code');
        },
      });
  }

  onSubmit() {
    if (this.loginForm.invalid) {
      this.toast.error('Enter your username, password and the 6-digit email code');
      return;
    }
    if (this.submitting()) return;

    const raw = this.loginForm.getRawValue();
    const data: UserSigninRequest = {
      username: raw.username!.trim(),
      password: raw.password!,
      otp: raw.otp!,
    };

    this.submitting.set(true);
    this.authService
      .signIn(data)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (res) => {
          this.authStore.setTokens(res.tokens.access_token, res.tokens.refresh_token);
          this.router.navigate(['/home']);
        },
        error: (err) => {
          this.toast.error(err?.error?.message || 'Login failed');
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

  redirectToRegister() {
    this.router.navigate(['/auth/register']);
  }

  redirectToForgotPassword() {
    this.router.navigate(['/auth/forgot-password']);
  }
}
