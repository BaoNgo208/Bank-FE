import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { finalize } from 'rxjs';
import Swal from 'sweetalert2';
import { WalletCurrencySettingService } from './services/wallet-currency.service';
import { UpdateWalletSettingsRequest, WalletSettings } from './types/wallet-currency.type';

type Field = keyof UpdateWalletSettingsRequest;

@Component({
  selector: 'app-wallet-currency-compnent',
  imports: [ReactiveFormsModule, CommonModule],
  templateUrl: './wallet-currency.component.html',
})
export class WalletCurrencyComponent {
  private fb = inject(FormBuilder);
  private toast = inject(ToastrService);
  private service = inject(WalletCurrencySettingService);

  readonly fields: { name: Field; label: string; unit: string; hint: string }[] = [
    {
      name: 'deposit_fee_percent',
      label: 'Deposit fee',
      unit: '%',
      hint: 'Deducted from every approved deposit.',
    },
    {
      name: 'min_deposit_amount',
      label: 'Minimum deposit',
      unit: 'USD',
      hint: 'Smallest amount a user can top up.',
    },
    {
      name: 'min_withdraw_amount',
      label: 'Minimum withdrawal',
      unit: 'USD',
      hint: 'Smallest amount a user can withdraw from the wallet.',
    },
    {
      name: 'min_card_funding_amount',
      label: 'Minimum card funding',
      unit: 'USD',
      hint: 'Not used by Infini cards: their top up minimum is fixed at 10 USD.',
    },
  ];

  settings = signal<WalletSettings | null>(null);
  loadError = signal<string | null>(null);
  saving = signal(false);

  form = this.fb.group({
    deposit_fee_percent: [0, [Validators.required, Validators.min(0), Validators.max(99.99)]],
    min_deposit_amount: [0, [Validators.required, Validators.min(0.000001)]],
    min_withdraw_amount: [0, [Validators.required, Validators.min(0.000001)]],
    min_card_funding_amount: [0, [Validators.required, Validators.min(0.000001)]],
  });

  ngOnInit() {
    this.load();
  }

  load() {
    this.loadError.set(null);
    this.service.getSettings().subscribe({
      next: (res) => this.show(res.data),
      error: (err) => this.loadError.set(err?.error?.message ?? 'Unable to load the settings.'),
    });
  }

  reset() {
    const current = this.settings();
    if (current) this.show(current);
  }

  isInvalid(name: Field): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.dirty || control.touched);
  }

  async save() {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    // These values change what every user pays.
    const answer = await Swal.fire({
      icon: 'warning',
      title: 'Save wallet settings?',
      text: 'The new fee and limits apply to all users immediately.',
      showCancelButton: true,
      confirmButtonText: 'Save',
      confirmButtonColor: '#dc2626',
    });
    if (!answer.isConfirmed) return;

    this.saving.set(true);
    this.service
      .updateSettings(this.form.getRawValue() as UpdateWalletSettingsRequest)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (res) => {
          this.show(res.data);
          this.toast.success('Wallet settings saved');
        },
        error: (err) => this.toast.error(err?.error?.message || 'Update failed'),
      });
  }

  private show(data: WalletSettings) {
    this.settings.set(data);
    this.form.reset({
      deposit_fee_percent: data.deposit_fee_percent,
      min_deposit_amount: data.min_deposit_amount,
      min_withdraw_amount: data.min_withdraw_amount,
      min_card_funding_amount: data.min_card_funding_amount,
    });
  }
}
