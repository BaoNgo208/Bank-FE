import { Component, inject, signal, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CountUpDirective } from '../../utils/count-up.directive';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { WalletFacade } from './facades/wallet.facade';
import { Stablecoin, WithdrawOrderStatus } from './types/wallet.type';
import { WalletStore } from './stores/wallet.store';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';
import Swal from 'sweetalert2';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule } from '@angular/material/paginator';
import { WalletUiStore } from './stores/wallet-ui.store';
import { WidthdrawlComponent } from './components/widthdrawl.component';
import { ToastrService } from 'ngx-toastr';
import { DepositTransactionsComponent } from '../wallet-transactions/deposits/deposit-transactions.component';
import { WithdrawalTransactionComponent } from '../wallet-transactions/withdrawals/withdrawal-transactions.component';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { finalize } from 'rxjs';
import { WalletAccessService } from './services/wallet-access.service';
import { ExternalAddressModalComponent } from './components/external-address-modal.component';

@Component({
  selector: 'app-wallet-component',
  standalone: true,
  imports: [
    CountUpDirective,
    ReactiveFormsModule,
    CommonModule,
    FormsModule,
    PaginationComponent,
    MatTableModule,
    MatPaginatorModule,
    WidthdrawlComponent,
    DepositTransactionsComponent,
    WithdrawalTransactionComponent,
    LoadingOverlayComponent,
    ExternalAddressModalComponent,
  ],
  templateUrl: './wallet.component.html',
})
export class WalletComponent {
  private toast = inject(ToastrService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private walletAccessService = inject(WalletAccessService);

  protected walletStore = inject(WalletStore);
  protected walletUiStore = inject(WalletUiStore);
  protected walletFacade = inject(WalletFacade);

  @ViewChild(DepositTransactionsComponent)
  depositTransactionsComponent!: DepositTransactionsComponent;

  walletBalance = signal<number>(0.0);

  showTopupModal = false;
  amount = 100;
  showPaymentModal = false;
  countdown = signal('60:00');
  private timer: any;
  private seconds = 3600;
  depositPreview = this.walletStore.depositPreview;
  proofFile: File | null = null;
  proofPreview: string | null = null;
  showCurrencyModal = false;
  showExternalAddressModal = false;
  private pendingWalletAction: (() => void) | null = null;
  currency: Stablecoin = Stablecoin.USDT;
  Stablecoin = Stablecoin;

  WithdrawOrderStatus = WithdrawOrderStatus;

  @ViewChild(WithdrawalTransactionComponent)
  withdrawalTransactions?: WithdrawalTransactionComponent;

  /** Amount credited after the fee; the server calculates the final value. */
  get receiveAmount(): number {
    const fee = this.walletStore.depositConfig()?.fee_percent ?? 0;
    return Math.max((this.amount || 0) * (1 - fee / 100), 0);
  }

  get amountError(): string {
    const min = this.walletStore.depositConfig()?.min_amount ?? 0;
    if (!this.amount || this.amount <= 0) return 'Enter an amount';
    return this.amount < min ? `Minimum top up is ${min} USD` : '';
  }

  ngOnInit() {
    this.loadBalance();
    if (this.route.snapshot.queryParamMap.get('action') === 'topup') {
      this.router.navigate([], { queryParams: {}, replaceUrl: true });
      this.openModal();
    }
  }

  /** Reloads the balance and withdrawal history after a withdrawal changed them. */
  onWithdrawalChanged() {
    this.loadBalance();
    this.withdrawalTransactions?.reload();
  }

  private loadBalance() {
    this.walletFacade.getBalance().subscribe({
      next: (res) => {
        this.walletBalance.set(res.data.wallet_balance);
      },
      error: (err) => {
        this.toast.error(err?.error?.message);
      },
    });
  }

  openWidthdrawlModal() {
    this.runIfWalletConfigured(() => this.walletUiStore.showWithdrawModal.set(true));
  }

  // ── Proof upload ──────────────────────────────────────────────────────
  onProofSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.proofFile = file;
    const reader = new FileReader();
    reader.onload = () => (this.proofPreview = reader.result as string);
    reader.readAsDataURL(file);
  }

  submitProof(): void {
    if (!this.proofFile) {
      Swal.fire({
        icon: 'warning',
        title: 'Proof Image Required',
        text: 'Please upload your transfer proof before submitting.',
        confirmButtonText: 'OK',
      });
      return;
    }
    this.walletFacade.loading.set(true);
    const file = this.proofFile;

    this.walletFacade
      .createDepositOrder({ amount: this.amount })
      .pipe(finalize(() => this.walletFacade.loading.set(false)))
      .subscribe({
        next: (res) => {
          const order = res.data;
          this.depositTransactionsComponent.addOptimisticOrder(order);
          this.walletStore.depositOrder.set(order);

          this.walletFacade.uploadDepositImages(order.order_no, [file]);
          this.closePaymentModal();
          this.showTopupModal = false;

          this.resetDepositForm();
          this.toast.success('Create top up request successfully');
        },
        error: (err) => {
          this.toast.error(err?.error?.message || 'Create order failed');
        },
      });
  }

  private resetDepositForm() {
    this.amount = 100;
    this.proofFile = null;
    this.proofPreview = null;
  }
  // ── Modal / payment ───────────────────────────────────────────────────
  copyAddress(): void {
    const preview = this.depositPreview();
    if (!preview) return;
    navigator.clipboard.writeText(preview.address);
    this.toast.success('Address copied');
  }

  openModal(): void {
    this.runIfWalletConfigured(() => {
      this.walletFacade.getDepositConfig(Stablecoin.USD);
      this.showTopupModal = true;
    });
  }
  closeModal(): void {
    this.showTopupModal = false;
  }

  openPaymentModal(): void {
    if (this.amountError) return;
    this.walletFacade.previewDeposit({ amount: this.amount }, () => {
      this.seconds = 3600;
      this.countdown.set('60:00');
      this.showPaymentModal = true;
      this.startCountdown();
    });
  }

  closePaymentModal(): void {
    this.showPaymentModal = false;
    clearInterval(this.timer);
  }

  private startCountdown(): void {
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      this.seconds--;
      const m = Math.floor(this.seconds / 60);
      const s = this.seconds % 60;
      this.countdown.set(`${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
      if (this.seconds <= 0) clearInterval(this.timer);
    }, 1000);
  }

  private runIfWalletConfigured(action: () => void): void {
    this.walletAccessService.checkConfigured().subscribe({
      next: (configured) => {
        if (!configured) {
          this.pendingWalletAction = action;
          this.showExternalAddressModal = true;
          return;
        }

        action();
      },
      error: () => {
        this.toast.error('Unable to verify your wallet address. Please try again.');
      },
    });
  }

  onExternalAddressCreated(): void {
    this.showExternalAddressModal = false;

    const action = this.pendingWalletAction;
    this.pendingWalletAction = null;
    action?.();
  }

  closeExternalAddressModal(): void {
    this.showExternalAddressModal = false;
    this.pendingWalletAction = null;
  }
}
