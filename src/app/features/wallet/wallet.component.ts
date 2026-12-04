import { Component, effect, inject, signal, untracked, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CountUpDirective } from '../../utils/count-up.directive';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { WalletFacade } from './facades/wallet.facade';
import {
  CryptoNetwork,
  Stablecoin,
  WithdrawOrderStatus,
  WithdrawSummaryResponse,
} from './types/wallet.type';
import { DepositService } from './services/deposit.service';
import { WidthdrawlService } from './services/widthdrawl.service';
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
import { finalize, switchMap } from 'rxjs';
import { proofImageError, PROOF_IMAGE_TYPES } from '../../utils/proof-image.util';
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
  private depositService = inject(DepositService);
  private withdrawService = inject(WidthdrawlService);

  protected walletStore = inject(WalletStore);
  protected walletUiStore = inject(WalletUiStore);
  protected walletFacade = inject(WalletFacade);

  @ViewChild(DepositTransactionsComponent)
  depositTransactionsComponent!: DepositTransactionsComponent;

  walletBalance = signal<number>(0.0);
  /** Withdrawal minimum and the configured wallet address. */
  withdrawInfo = signal<WithdrawSummaryResponse | null>(null);

  constructor() {
    // Reloads when the address is saved from any window.
    effect(() => {
      this.walletAccessService.configured();
      untracked(() => this.loadWalletInfo());
    });
  }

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
  depositCurrency: Stablecoin = Stablecoin.USDT;
  depositNetwork: CryptoNetwork = CryptoNetwork.TRC20;
  readonly proofTypes = PROOF_IMAGE_TYPES;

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

  get depositNetworks(): CryptoNetwork[] {
    return this.depositCurrency === Stablecoin.USDC
      ? [CryptoNetwork.BASE, CryptoNetwork.BEP20]
      : [CryptoNetwork.TRC20, CryptoNetwork.BEP20];
  }

  onDepositCurrencyChange(currency: Stablecoin) {
    this.depositCurrency = currency;
    this.depositNetwork = this.depositNetworks[0];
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

  // Shown beside the balance; a failure leaves a dash and does not interrupt the page.
  private loadWalletInfo() {
    this.depositService.getDepositConfig(Stablecoin.USD).subscribe({
      next: (res) => this.walletStore.depositConfig.set(res.data),
      error: () => {},
    });
    this.withdrawService.getWithdrawSummary().subscribe({
      next: (res) => this.withdrawInfo.set(res.data),
      error: () => {},
    });
  }

  copyWalletAddress(address: string) {
    navigator.clipboard.writeText(address);
    this.toast.success('Address copied');
  }

  openWidthdrawlModal() {
    this.runIfWalletConfigured(() => this.walletUiStore.showWithdrawModal.set(true));
  }

  // ── Proof upload ──────────────────────────────────────────────────────
  async onProofSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // The same file can be chosen again.
    if (!file) return;

    const error = await proofImageError(file);
    if (error) {
      this.proofFile = null;
      this.proofPreview = null;
      this.toast.error(error);
      return;
    }
    this.proofFile = file;
    const reader = new FileReader();
    reader.onload = () => (this.proofPreview = reader.result as string);
    reader.readAsDataURL(file);
  }

  submitProof(): void {
    const preview = this.depositPreview();
    if (!preview) return;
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
    let orderCreated = false;

    this.walletFacade
      // The order must match the address the user was shown.
      .createDepositOrder({
        amount: this.amount,
        currency: preview.currency,
        network: preview.network as CryptoNetwork,
      })
      .pipe(
        switchMap((res) => {
          orderCreated = true;
          this.walletStore.depositOrder.set(res.data);
          return this.walletFacade.uploadDepositImages(res.data.order_no, [file]);
        }),
        finalize(() => this.walletFacade.loading.set(false)),
      )
      .subscribe({
        next: () => {
          this.finishDeposit();
          this.toast.success('Create top up request successfully');
        },
        error: (err) => {
          if (!orderCreated) {
            this.toast.error(err?.error?.message || 'Create order failed');
            return;
          }
          // The order exists: do not create it twice, the proof can be added from the history.
          this.finishDeposit();
          Swal.fire({
            icon: 'warning',
            title: 'Proof not uploaded',
            text: `${err?.error?.message || 'The upload failed.'} Your order was created: use "Upload proof" in Deposit history.`,
            confirmButtonColor: '#ef4444',
          });
        },
      });
  }

  private finishDeposit() {
    this.closePaymentModal();
    this.showTopupModal = false;
    this.resetDepositForm();
    this.depositTransactionsComponent?.reload();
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
    this.walletFacade.getDepositConfig(Stablecoin.USD);
    this.showTopupModal = true;
  }
  closeModal(): void {
    this.showTopupModal = false;
  }

  openPaymentModal(): void {
    if (this.amountError) return;
    const request = {
      amount: this.amount,
      currency: this.depositCurrency,
      network: this.depositNetwork,
    };
    this.walletFacade.previewDeposit(request, () => {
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
