import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize, Subscription } from 'rxjs';
import Swal from 'sweetalert2';
import { PaginationComponent } from '../../../../../shared/components/pagination/pagination.component';
import {
  monthName,
  MonthPickerComponent,
  toMonth,
} from '../../../shared/month-picker/month-picker.component';
import { CashbackService } from '../../services/cashback.service';
import { CashbackRefundResponse } from '../../types/type';

type CashbackConfirmAction = 'approve' | 'reject';

@Component({
  selector: 'app-pending-cashback-component',
  imports: [CommonModule, PaginationComponent, RouterLink, MonthPickerComponent],
  templateUrl: './pending-cashbacks.component.html',
})
export class PendingCashbacksComponent implements OnDestroy {
  private cashbackService = inject(CashbackService);
  private request?: Subscription;

  readonly currentMonth = toMonth(new Date());
  month = signal(this.currentMonth);

  rows = signal<CashbackRefundResponse[]>([]);
  page = signal(1);
  pageSize = signal(15);
  totalItems = signal(0);
  loading = signal(false);
  saving = signal(false);
  confirmAction = signal<CashbackConfirmAction | null>(null);

  /** Selected user ID -> cashback amount. Kept across pages, never across months. */
  selected = signal<ReadonlyMap<number, number>>(new Map());
  selectedCount = computed(() => this.selected().size);
  selectedAmount = computed(() => [...this.selected().values()].reduce((a, b) => a + b, 0));

  pageSpent = computed(() => this.rows().reduce((sum, row) => sum + Number(row.total_spent), 0));
  pageCashback = computed(() =>
    this.rows().reduce((sum, row) => sum + Number(row.cashback_amount), 0),
  );
  /** True when the totals above only cover part of the month. */
  partial = computed(() => this.totalItems() > this.rows().length);

  allOnPage = computed(
    () => this.rows().length > 0 && this.rows().every((row) => this.selected().has(row.user_id)),
  );
  someOnPage = computed(() => this.rows().some((row) => this.selected().has(row.user_id)));

  get monthLabel(): string {
    return monthName(this.month());
  }

  ngOnInit() {
    this.load();
  }

  ngOnDestroy() {
    this.request?.unsubscribe();
  }

  changeMonth(month: string) {
    this.month.set(month);
    // A selection belongs to one month: users picked elsewhere must never be approved here.
    this.selected.set(new Map());
    this.rows.set([]);
    this.totalItems.set(0);
    this.page.set(1);
    this.load();
  }

  onPageChange(page: number) {
    this.page.set(page);
    this.load();
  }

  toggle(row: CashbackRefundResponse, checked: boolean) {
    this.select([row], checked);
  }

  toggleAll(checked: boolean) {
    this.select(this.rows(), checked);
  }

  open(action: CashbackConfirmAction) {
    if (this.selectedCount() > 0) this.confirmAction.set(action);
  }

  submit() {
    const action = this.confirmAction();
    const userIds = [...this.selected().keys()];
    if (!action || userIds.length === 0 || this.saving()) return;

    const request = { user_ids: userIds };
    const call =
      action === 'approve'
        ? this.cashbackService.approveCashbackBatch(this.month(), request)
        : this.cashbackService.rejectCashbackBatch(this.month(), request);

    this.saving.set(true);
    call
      .pipe(
        finalize(() => {
          this.saving.set(false);
          this.confirmAction.set(null);
        }),
      )
      .subscribe({
        next: () => {
          this.selected.set(new Map());
          this.page.set(1);
          this.load();
          Swal.fire({
            icon: 'success',
            title: action === 'approve' ? 'Cashback approved' : 'Cashback rejected',
            confirmButtonColor: '#dc2626',
          });
        },
        error: (err) => {
          Swal.fire({
            icon: 'error',
            title: 'Error',
            text: err?.error?.message || 'Something went wrong',
            confirmButtonColor: '#dc2626',
          });
          this.load();
        },
      });
  }

  private select(rows: CashbackRefundResponse[], checked: boolean) {
    const next = new Map(this.selected());
    for (const row of rows) {
      if (checked) next.set(row.user_id, Number(row.cashback_amount));
      else next.delete(row.user_id);
    }
    this.selected.set(next);
  }

  private load() {
    // An answer for an earlier month or page must not replace the current one.
    this.request?.unsubscribe();
    this.loading.set(true);
    this.request = this.cashbackService
      .getPendingCashback(this.month(), this.page() - 1)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.rows.set(res.data.items);
          this.totalItems.set(res.data.total_size);
          this.pageSize.set(res.data.size || 15);
          // Amounts are recalculated regularly: refresh those already selected.
          this.select(
            res.data.items.filter((row) => this.selected().has(row.user_id)),
            true,
          );
        },
        error: (err) => {
          this.rows.set([]);
          this.totalItems.set(0);
          Swal.fire({
            icon: 'error',
            title: 'Error',
            text: err?.error?.message,
            confirmButtonColor: '#dc2626',
          });
        },
      });
  }
}
