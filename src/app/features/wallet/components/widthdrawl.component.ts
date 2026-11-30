import { CommonModule } from '@angular/common';
import { Component, EventEmitter, inject, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { finalize } from 'rxjs';
import Swal from 'sweetalert2';
import { LoadingOverlayComponent } from '../../../shared/components/loading-overlay/loading-overlay.component';
import { OtpModalComponent } from '../../../shared/components/otp/otp-modal.component';
import { WalletFacade } from '../facades/wallet.facade';
import { WidthdrawlService } from '../services/widthdrawl.service';
import { WalletUiStore } from '../stores/wallet-ui.store';
import { WithdrawSummaryResponse } from '../types/wallet.type';

@Component({
  selector: 'app-widthdraw-component',
  imports: [CommonModule, FormsModule, OtpModalComponent, LoadingOverlayComponent],
  templateUrl: './widthdrawl.component.html',
})
export class WidthdrawlComponent {
  private walletFacade = inject(WalletFacade);
  private withdrawlService = inject(WidthdrawlService);
  private toast = inject(ToastrService);
  protected walletUiStore = inject(WalletUiStore);

  /** A withdrawal order was created or changed: balance and history are out of date. */
  @Output() readonly changed = new EventEmitter<void>();

  loading = signal(false);
  showOtpModal = signal(false);
  withdrawSummary = signal<WithdrawSummaryResponse | null>(null);

  withdrawAmount = 50;
  orderNo = '';

  ngOnInit() {
    this.withdrawlService.getWithdrawSummary().subscribe({
      next: (res) => this.withdrawSummary.set(res.data),
      error: (err) => this.toast.error(err?.error?.message),
    });
  }

  get amountError(): string {
    const summary = this.withdrawSummary();
    if (!this.withdrawAmount || this.withdrawAmount <= 0) return 'Enter an amount';
    if (!summary) return '';
    const min = Number(summary.minimum_withdrawal_amount);
    if (this.withdrawAmount < min) return `Minimum withdrawal is ${min} USD`;
    return this.withdrawAmount > Number(summary.balance) ? 'Insufficient balance' : '';
  }

  submitWithdraw() {
    if (this.amountError || this.loading()) return;
    this.loading.set(true);
    this.walletFacade
      .createWithdrawOrder({ amount: this.withdrawAmount })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.orderNo = res.data.order_no;
          this.showOtpModal.set(true);
          this.changed.emit();
        },
        error: (err) => {
          Swal.fire({
            icon: 'error',
            title: 'Create failed',
            text: err?.error?.message,
            confirmButtonColor: '#ef4444',
          }).then((result) => {
            // An earlier order is still waiting for its code.
            if (result.isConfirmed && err?.error?.status === 409 && err.error.data) {
              this.orderNo = err.error.data;
              this.showOtpModal.set(true);
            }
          });
        },
      });
  }

  ConfirmOtp(otp: string) {
    if (this.loading()) return;
    this.loading.set(true);
    this.walletFacade
      .confirmWithdrawOtp({ orderNo: this.orderNo, otp })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: () => {
          this.changed.emit();
          this.showOtpModal.set(false);
          this.walletUiStore.showWithdrawModal.set(false);
          Swal.fire({
            icon: 'success',
            title: 'Withdrawal request created',
            text: 'It is now waiting for admin approval.',
            confirmButtonColor: '#ef4444',
          });
        },
        error: (err) => {
          // Too many wrong codes or an expired code changes the order status.
          this.changed.emit();
          Swal.fire({
            icon: 'error',
            title: 'OTP failed',
            text: err?.error?.message,
            confirmButtonColor: '#ef4444',
          });
        },
      });
  }

  closeWithdrawModal() {
    this.walletUiStore.showWithdrawModal.set(false);
  }
}
