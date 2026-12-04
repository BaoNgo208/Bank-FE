import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { finalize } from 'rxjs';
import Swal from 'sweetalert2';
import { Stablecoin } from '../../../wallet/types/wallet.type';
import { DepositAdressFacade } from '../facades/deposit-address.facade';
import { DepositAddressResponse } from '../type/deposit-management.type';

// The combinations the backend accepts.
const NETWORKS: Record<string, { value: string; label: string }[]> = {
  USDT: [
    { value: 'TRC20', label: 'Tron (TRC20)' },
    { value: 'BEP20', label: 'BNB Smart Chain (BEP20)' },
  ],
  USDC: [
    { value: 'BASE', label: 'Base' },
    { value: 'BEP20', label: 'BNB Smart Chain (BEP20)' },
  ],
};

@Component({
  selector: 'app-deposit-address-component',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule],
  templateUrl: './deposit-address.component.html',
})
export class DepositAddressComponent {
  private fb = inject(FormBuilder);
  private facade = inject(DepositAdressFacade);
  private toast = inject(ToastrService);

  addresses = signal<DepositAddressResponse[]>([]);
  loading = signal(true);
  saving = signal(false);

  form = this.fb.nonNullable.group({
    currency: [Stablecoin.USDT as Stablecoin, Validators.required],
    network: ['TRC20', Validators.required],
    address: ['', [Validators.required, Validators.maxLength(255)]],
  });

  get networks() {
    return NETWORKS[this.form.controls.currency.value] ?? [];
  }

  /** Only one address per currency and network is allowed. */
  get networkTaken(): boolean {
    const { currency, network } = this.form.getRawValue();
    return this.addresses().some((item) => item.currency === currency && item.network === network);
  }

  ngOnInit() {
    this.form.controls.currency.valueChanges.subscribe(() =>
      this.form.controls.network.setValue(this.networks[0]?.value ?? ''),
    );
    this.load();
  }

  load() {
    this.loading.set(true);
    this.facade
      .getDepositAddresses()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => this.addresses.set(res.data),
        error: (err) => this.toast.error(err?.error?.message || 'Unable to load addresses'),
      });
  }

  onSubmit() {
    const value = this.form.getRawValue();
    const address = value.address.trim();
    if (this.form.invalid || !address || this.networkTaken || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.facade
      .createDepositAddress({ ...value, address })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toast.success('Deposit address added');
          this.form.controls.address.reset('');
          this.load();
        },
        error: (err) => this.toast.error(err?.error?.message || 'Unable to add the address'),
      });
  }

  async remove(item: DepositAddressResponse) {
    const answer = await Swal.fire({
      icon: 'warning',
      title: `Delete the ${item.currency} ${item.network} address?`,
      text: `Users can no longer deposit ${item.currency} on ${item.network} until a new address is added.`,
      showCancelButton: true,
      confirmButtonText: 'Delete',
      confirmButtonColor: '#dc2626',
    });
    if (!answer.isConfirmed) return;

    this.facade.deleteDepositAddress(item.id).subscribe({
      next: () => {
        this.toast.success('Deposit address deleted');
        this.load();
      },
      error: (err) => this.toast.error(err?.error?.message || 'Unable to delete the address'),
    });
  }

  copy(address: string) {
    navigator.clipboard.writeText(address);
    this.toast.success('Address copied');
  }
}
