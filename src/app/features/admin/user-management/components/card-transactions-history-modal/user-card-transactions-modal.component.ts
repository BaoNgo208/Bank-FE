import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { Subscription } from 'rxjs';
import { PaginationComponent } from '../../../../../shared/components/pagination/pagination.component';
import { dateRangeValidator } from '../../../../../utils/form-validator.util';
import { toUtcEndOfDay, toUtcStartOfDay } from '../../../../../utils/utc.util';
import { TransactionTableComponent } from '../../../../card_transactions/components/transaction-table/transaction-table.component';
import {
  INFINI_TRANSACTION_STATUSES,
  INFINI_TRANSACTION_TYPES,
  InfiniTransaction,
  InfiniTransactionFilters,
  InfiniTransactionPage,
} from '../../../../wallet/types/infini-card.type';
import { CardTransactionsService } from '../../services/card-transactions.service';

@Component({
  selector: 'app-user-card-transactions-modal',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, PaginationComponent, TransactionTableComponent],
  templateUrl: './user-card-transactions-modal.component.html',
})
export class UserCardTransactionsModalComponent implements OnChanges {
  @Input({ required: true }) userId!: number;
  @Input() displayName = '';

  @Output() closed = new EventEmitter<void>();

  private fb = inject(FormBuilder);
  private transactions = inject(CardTransactionsService);
  private toast = inject(ToastrService);
  private request?: Subscription;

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

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['userId'] && this.userId) this.onReset();
  }

  close(): void {
    this.closed.emit();
  }

  private load() {
    this.request?.unsubscribe();
    this.request = this.transactions
      .getUserCardTransactions(this.userId, this.page() - 1, this.filters)
      .subscribe({
        next: (res) => this.show(res.data),
        error: (err) => this.toast.error(err?.error?.message ?? 'Unable to load transactions'),
      });
  }
}
