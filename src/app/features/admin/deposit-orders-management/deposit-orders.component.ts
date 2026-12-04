import { CommonModule } from '@angular/common';
import { Component, inject, OnDestroy, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { finalize, Subscription } from 'rxjs';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { dateRangeValidator } from '../../../utils/form-validator.util';
import { ImagePreviewComponent } from '../shared/image-preview/image-preview.component';
import { toUtcEndOfDay, toUtcStartOfDay } from '../../../utils/utc.util';
import {
  OrderDecisionModalComponent,
  OrderDetail,
} from '../shared/order-decision-modal/order-decision-modal.component';
import { DepositService } from './services/deposit.service';
import { DepositOrderListAdminResponse, DepositOrderStatus } from './types/deposit.type';


interface Decision {
  orderNo: string;
  approve: boolean;
  title: string;
  effect: string;
  details: OrderDetail[];
  images: string[] | null;
}

@Component({
  selector: 'admin-deposit-orders-component',
  imports: [
    ReactiveFormsModule,
    CommonModule,
    PaginationComponent,
    OrderDecisionModalComponent,
    ImagePreviewComponent,
  ],
  templateUrl: './deposit-orders.component.html',
})
export class DepositOrdersComponent implements OnDestroy {
  private fb = inject(FormBuilder);
  private toast = inject(ToastrService);
  private service = inject(DepositService);
  private request?: Subscription;

  readonly statuses = DepositOrderStatus;

  orders = signal<DepositOrderListAdminResponse[]>([]);
  loading = signal(false);
  saving = signal(false);
  decision = signal<Decision | null>(null);
  preview = signal<string[] | null>(null);
  page = signal(1);
  pageSize = signal(15);
  totalItems = signal(0);

  searchForm = this.fb.group(
    {
      orderNo: [''],
      username: [''],
      status: [null as DepositOrderStatus | null],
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

  decide(order: DepositOrderListAdminResponse, approve: boolean) {
    this.decision.set({
      orderNo: order.order_no,
      approve,
      title: `${approve ? 'Approve' : 'Reject'} deposit`,
      effect: approve
        ? `${order.expected_amount} USD will be added to the wallet of ${order.username}.`
        : 'Nothing will be added to the wallet.',
      details: [
        { label: 'Order', value: order.order_no },
        { label: 'User', value: `${order.username} (#${order.user_id})` },
        { label: 'Sent', value: `${order.amount} ${order.currency} (${order.network})`, strong: true },
        { label: 'Fee', value: `${order.fee} ${order.currency}` },
        { label: 'To credit', value: `${order.expected_amount} USD`, strong: true },
        ...(order.source_address
          ? [{ label: 'From (user)', value: order.source_address, mono: true }]
          : []),
        { label: 'To (ours)', value: order.destination_address, mono: true },
      ],
      images: order.image_urls ?? [],
    });
  }

  submit(note: string) {
    const current = this.decision();
    if (!current || this.saving()) return;
    const status = current.approve ? DepositOrderStatus.SUCCESS : DepositOrderStatus.FAILED;

    this.saving.set(true);
    this.service
      .updateDepositStatus(current.orderNo, { status, admin_note: note })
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
      .getAllDepositOrders(this.page() - 1, this.filters)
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
