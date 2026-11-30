import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { finalize } from 'rxjs';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';
import { dateRangeValidator } from '../../utils/form-validator.util';
import { toUtcEndOfDay, toUtcStartOfDay } from '../../utils/utc.util';
import { InfiniCardService } from '../wallet/services/infini-card.service';
import {
  INFINI_TRANSACTION_STATUSES,
  INFINI_TRANSACTION_TYPES,
  InfiniTransaction,
  InfiniTransactionFilters,
  InfiniTransactionPage,
} from '../wallet/types/infini-card.type';
import { TransactionTableComponent } from './components/transaction-table/transaction-table.component';

@Component({
  selector: 'app-transaction-records-component',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, PaginationComponent, TransactionTableComponent],
  templateUrl: './card_transactions.component.html',
})
export class CardTransactionsComponent {
  private fb = inject(FormBuilder);
  private cards = inject(InfiniCardService);
  private toast = inject(ToastrService);
  private destroyRef = inject(DestroyRef);

  syncing = signal(false);

  readonly types = INFINI_TRANSACTION_TYPES;
  readonly statuses = INFINI_TRANSACTION_STATUSES;

  rows = signal<InfiniTransaction[]>([]);
  page = signal(1);
  pageSize = signal(15);
  totalItems = signal(0);

  searchForm = this.fb.group(
    {
      last4: [''],
      merchant: [''],
      type: [null as string | null],
      status: [null as string | null],
      fromTime: [''],
      toTime: [''],
    },
    { validators: dateRangeValidator },
  );
  private filters: InfiniTransactionFilters = {};

  label(value: string): string {
    return value.replace(/_/g, ' ').toUpperCase();
  }

  onSearch() {
    if (this.searchForm.invalid) return;
    const f = this.searchForm.getRawValue();
    this.filters = {
      last4: f.last4?.trim() || undefined,
      merchant: f.merchant?.trim() || undefined,
      type: f.type ?? undefined,
      status: f.status ?? undefined,
      fromTime: toUtcStartOfDay(f.fromTime),
      toTime: toUtcEndOfDay(f.toTime),
    };
    this.page.set(1);
    this.load();
  }

  onReset() {
    this.searchForm.reset({ last4: '', merchant: '', fromTime: '', toTime: '' });
    this.filters = {};
    this.page.set(1);
    this.load();
  }

  onPageChange(page: number) {
    this.page.set(page);
    this.load();
  }

  private show(data: InfiniTransactionPage) {
    this.rows.set(data.items);
    this.totalItems.set(data.total_size);
    this.pageSize.set(data.size);
  }

  ngOnInit() {
    this.load();
    this.sync(false);
  }

  /** Fetches new transactions, then reloads the table. */
  sync(manual: boolean) {
    if (this.syncing()) return;
    this.syncing.set(true);
    this.cards
      .syncTransactions()
      .pipe(
        finalize(() => this.syncing.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (res) => {
          if (res.data.synced > 0) this.load();
          if (manual && res.data.failed > 0) {
            this.toast.warning('Some cards could not be updated. Please try again later.');
          }
        },
        error: (err) => {
          if (manual) this.toast.error(err?.error?.message ?? 'Unable to update transactions');
        },
      });
  }

  private load() {
    this.cards
      .getTransactions(this.page() - 1, this.filters)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => this.show(res.data),
        error: (err) => this.toast.error(err?.error?.message ?? 'Unable to load transactions'),
      });
  }
}
