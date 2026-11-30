import { CommonModule } from '@angular/common';
import { Component, inject, OnDestroy, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { finalize, Subscription } from 'rxjs';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { dateRangeValidator } from '../../../utils/form-validator.util';
import { toUtcEndOfDay, toUtcStartOfDay } from '../../../utils/utc.util';
import {
  OrderDecisionModalComponent,
  OrderDetail,
} from '../shared/order-decision-modal/order-decision-modal.component';
import { AdminWithdrawalsService } from './service/admin-widthdrawals.service';
import { WithdrawOrderListResponse } from './model/widthdrawl.model';
import { WithdrawOrderStatus } from '../../wallet/types/wallet.type';

interface Decision {
  orderNo: string;
  approve: boolean;
  title: string;
  effect: string;
  details: OrderDetail[];
  images: string[] | null;
}

@Component({
  selector: 'app-withdrawals-management',
  imports: [ReactiveFormsModule, CommonModule, PaginationComponent, OrderDecisionModalComponent],
  templateUrl: './withdrawals-management.component.html',
})
export class WithdrawalsManagementComponent implements OnDestroy {
  private fb = inject(FormBuilder);
  private toast = inject(ToastrService);
  private service = inject(AdminWithdrawalsService);
  private request?: Subscription;

  readonly statuses = WithdrawOrderStatus;

  orders = signal<WithdrawOrderListResponse[]>([]);
  loading = signal(false);
  saving = signal(false);
  decision = signal<Decision | null>(null);
  page = signal(1);
  pageSize = signal(15);
  totalItems = signal(0);

  searchForm = this.fb.group(
    {
      orderNo: [''],
      username: [''],
      status: [null as WithdrawOrderStatus | null],
      fromTime: [null as string | null],
      toTime: [null as string | null],
    },
    { validators: dateRangeValidator },
  );
  // Applied only after Search, so paging keeps the same filters.
  private filters = {};

  ngOnInit() {
    this.load();
  }

  ngOnDestroy() {
    this.request?.unsubscribe();
  }

  onSearch() {
    if (this.searchForm.invalid) return;
    const f = this.searchForm.getRawValue();
    this.filters = {
      orderNo: f.orderNo?.trim() || undefined,
      username: f.username?.trim() || undefined,
      status: f.status ?? undefined,
      fromTime: toUtcStartOfDay(f.fromTime),
      toTime: toUtcEndOfDay(f.toTime),
    };
    this.page.set(1);
    this.load();
  }

  onReset() {
    this.searchForm.reset({ orderNo: '', username: '' });
    this.filters = {};
    this.page.set(1);
    this.load();
  }

  onPageChange(page: number) {
    this.page.set(page);
    this.load();
  }

  /** Keeps both ends of an address, which is what people compare. */
  short(value: string | null | undefined): string {
    if (!value) return '-';
    return value.length > 16 ? `${value.slice(0, 6)}…${value.slice(-6)}` : value;
  }

  copy(value: string) {
    navigator.clipboard.writeText(value);
    this.toast.success('Copied to clipboard');
  }

  decide(order: WithdrawOrderListResponse, approve: boolean) {
    const amount = `${order.amount} ${order.currency}`;
    this.decision.set({
      orderNo: order.order_no,
      approve,
      title: `${approve ? 'Approve' : 'Reject'} withdrawal`,
      effect: approve
        ? `Approve only after you have sent ${amount} to the address below.`
        : `${order.amount} USD returns to the wallet of ${order.username}.`,
      details: [
        { label: 'Order', value: order.order_no },
        { label: 'User', value: order.username ?? '-' },
        { label: 'Amount', value: `${amount} (${order.network})`, strong: true },
        { label: 'Send to', value: order.to_address, mono: true },
      ],
      images: null,
    });
  }

  submit(note: string) {
    const current = this.decision();
    if (!current || this.saving()) return;
    const status = current.approve ? WithdrawOrderStatus.SUCCESS : WithdrawOrderStatus.FAILED;

    this.saving.set(true);
    this.service
      .updateWithdrawStatus(current.orderNo, { status, admin_note: note })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toast.success(current.approve ? 'Order approved' : 'Order rejected');
          this.decision.set(null);
          this.load();
        },
        error: (err) => {
          this.toast.error(err?.error?.message || 'Update failed');
          this.decision.set(null);
          this.load();
        },
      });
  }

  private load() {
    // An older response must not overwrite the latest table.
    this.request?.unsubscribe();
    this.loading.set(true);
    this.request = this.service
      .getAllWithdrawOrders(this.page() - 1, this.filters)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.orders.set(res.data.items ?? []);
          this.totalItems.set(res.data.total_size ?? 0);
          this.pageSize.set(res.data.size || 15);
        },
        error: (err) => {
          this.orders.set([]);
          this.totalItems.set(0);
          this.toast.error(err?.error?.message || 'Unable to load orders');
        },
      });
  }
}
