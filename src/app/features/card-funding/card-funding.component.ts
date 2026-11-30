import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { PaginationComponent } from '../../shared/components/pagination/pagination.component';
import { dateRangeValidator } from '../../utils/form-validator.util';
import { toUtcEndOfDay, toUtcStartOfDay } from '../../utils/utc.util';
import { InfiniCardService } from '../wallet/services/infini-card.service';
import {
  InfiniFundingHistoryFilters,
  InfiniFundingHistoryItem,
  InfiniFundingType,
  InfiniOrderStatus,
} from '../wallet/types/infini-card.type';

@Component({
  selector: 'app-card-funding-component',
  imports: [ReactiveFormsModule, CommonModule, PaginationComponent],
  templateUrl: './card-funding.component.html',
})
export class CardFundingComponent {
  private fb = inject(FormBuilder);
  private cards = inject(InfiniCardService);
  private toast = inject(ToastrService);
  private destroyRef = inject(DestroyRef);

  rows = signal<InfiniFundingHistoryItem[]>([]);
  page = signal(1);
  pageSize = signal(15);
  totalItems = signal(0);

  searchForm = this.fb.group(
    {
      last4: [''],
      type: [null as InfiniFundingType | null],
      status: [null as InfiniOrderStatus | null],
      fromTime: [null as string | null],
      toTime: [null as string | null],
    },
    { validators: dateRangeValidator },
  );
  private filters: InfiniFundingHistoryFilters = {};

  ngOnInit() {
    this.load();
  }

  onSearch() {
    if (this.searchForm.invalid) return;
    const f = this.searchForm.getRawValue();
    this.filters = {
      last4: f.last4?.trim() || undefined,
      type: f.type ?? undefined,
      status: f.status ?? undefined,
      fromTime: toUtcStartOfDay(f.fromTime),
      toTime: toUtcEndOfDay(f.toTime),
    };
    this.page.set(1);
    this.load();
  }

  onReset() {
    this.searchForm.reset({ last4: '' });
    this.filters = {};
    this.page.set(1);
    this.load();
  }

  onPageChange(page: number) {
    this.page.set(page);
    this.load();
  }

  typeLabel(type: InfiniFundingType): string {
    return type === 'TOP_UP' ? 'TOP UP' : 'WITHDRAW';
  }

  statusLabel(status: InfiniOrderStatus): string {
    if (status === 'SUCCEEDED') return 'SUCCESS';
    return status === 'REVIEW_REQUIRED' ? 'IN REVIEW' : status;
  }

  private load() {
    this.cards
      .getFundingHistory(this.page() - 1, this.filters)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.rows.set(res.data.items);
          this.totalItems.set(res.data.total_size);
          this.pageSize.set(res.data.size);
        },
        error: (err) => this.toast.error(err?.error?.message ?? 'Unable to load history'),
      });
  }
}
