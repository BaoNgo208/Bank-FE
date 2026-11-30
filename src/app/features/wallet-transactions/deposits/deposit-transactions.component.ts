import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, Input } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { WalletFacade } from '../../wallet/facades/wallet.facade';
import { ToastrService } from 'ngx-toastr';
import { finalize } from 'rxjs';
import { proofImageError, PROOF_IMAGE_TYPES } from '../../../utils/proof-image.util';
import { dateRangeValidator } from '../../../utils/form-validator.util';
import { DepositOrderStatus } from '../../admin/deposit-orders-management/types/deposit.type';
import { toUtcEndOfDay, toUtcStartOfDay } from '../../../utils/utc.util';

@Component({
  selector: 'app-widthdrawal-list-component',
  imports: [ReactiveFormsModule, CommonModule, PaginationComponent],
  templateUrl: './deposit-transactions.component.html',
})
export class DepositTransactionsComponent {
  @Input() isPagination = true;

  private fb = inject(FormBuilder);
  private walletFacade = inject(WalletFacade);
  private cd = inject(ChangeDetectorRef);
  private toast = inject(ToastrService);

  rechargePage = 1;
  rechargePageSize = 10;
  rechargeTotalItems = 0;
  isSearching = false;
  uploadingOrder: string | null = null;
  readonly proofTypes = PROOF_IMAGE_TYPES;

  form = this.fb.group({
    rechargeRows: this.fb.array([]),
    transferRows: this.fb.array([]),
  });
  searchForm = this.fb.group(
    {
      orderNo: [''],
      address: [''],
      status: [null],
      fromTime: [null],
      toTime: [null],
    },
    { validators: dateRangeValidator },
  );

  DepositOrderStatus = DepositOrderStatus;

  get rechargeRows(): FormArray {
    return this.form.get('rechargeRows') as FormArray;
  }

  ngOnInit() {
    this.loadRechargePage();
  }

  onSearchClick(): void {
    this.rechargePage = 1;
    this.onSearch();
  }

  onSearch() {
    this.isSearching = true;
    const f = this.searchForm.value;

    this.walletFacade
      .searchDepositOrders(this.rechargePage - 1, {
        orderNo: f.orderNo ?? undefined,
        address: f.address ?? undefined,
        status: f.status ?? undefined,
        fromTime: toUtcStartOfDay(f.fromTime),
        toTime: toUtcEndOfDay(f.toTime),
      })
      .subscribe({
        next: (res) => {
          this.updateTable(res.data.items);
          this.rechargeTotalItems = res.data.total_size;
          this.cd.markForCheck();
        },
      });
  }

  updateTable(orders: any[]) {
    this.rechargeRows.clear();

    orders.forEach((order) => {
      this.rechargeRows.push(
        this.fb.group({
          order_no: [order.order_no],
          currency: [order.currency],
          network: [order.network],
          address: [order.address],
          amount: [order.amount],
          expected_amount: [order.expected_amount],
          status: [order.status],
          admin_note: [order.admin_note],
          has_proof: [order.has_proof],
          created_at: [order.created_at],
        }),
      );
    });

    this.cd.detectChanges();
  }

  onReset() {
    this.isSearching = false;
    // 1. Reset form
    this.searchForm.reset({
      orderNo: '',
      address: '',
      status: null,
      fromTime: null,
      toTime: null,
    });

    // 2. Reset page về 1
    this.rechargePage = 1;

    // this.cd.detectChanges();
    this.loadRechargePage();
  }

  /** Reloads the current view. */
  reload(): void {
    if (this.isSearching) {
      this.onSearch();
    } else {
      this.loadRechargePage();
    }
  }

  async uploadProof(orderNo: string, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.uploadingOrder) return;

    const error = await proofImageError(file);
    if (error) {
      this.toast.error(error);
      return;
    }
    this.uploadingOrder = orderNo;
    this.cd.detectChanges();
    this.walletFacade
      .uploadDepositImages(orderNo, [file])
      .pipe(
        finalize(() => {
          this.uploadingOrder = null;
          this.cd.detectChanges();
        }),
      )
      .subscribe({
        next: () => {
          this.toast.success('Payment proof uploaded');
          this.reload();
        },
        error: (err) => this.toast.error(err?.error?.message || 'Upload failed'),
      });
  }

  copyAddressRecord(value: string | null | undefined) {
    if (!value) return;

    navigator.clipboard.writeText(value);

    this.toast.success('Copied to clipboard');
  }

  onRechargePageChange(page: number): void {
    this.rechargePage = page;
    if (this.isSearching) {
      this.onSearch();
    } else {
      this.loadRechargePage();
    }
  }
  onRechargePageSizeChange(size: number): void {
    this.rechargePageSize = size;
    this.rechargePage = 1;
    this.loadRechargePage();
  }

  private loadRechargePage(): void {
    this.walletFacade.getDepositOrders(this.rechargePage - 1).subscribe((res) => {
      const content = this.isPagination ? res.data.items : res.data.items.slice(0, 5);
      const total = res.data.total_size;

      this.rechargeTotalItems = total;

      this.rechargeRows.clear();
      content.forEach((item: any) => this.rechargeRows.push(this.fb.group(item)));

      this.cd.detectChanges();
    });
  }
}
