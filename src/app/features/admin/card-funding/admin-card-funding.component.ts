import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { dateRangeValidator } from '../../../utils/form-validator.util';
import { toUtcEndOfDay, toUtcStartOfDay } from '../../../utils/utc.util';
import {
  InfiniFundingHistoryItem,
  InfiniFundingType,
  InfiniOrderStatus,
} from '../../wallet/types/infini-card.type';
import { AdminCardService, AdminFundingFilters } from '../card-management/services/admin-card.service';

@Component({
  selector: 'app-admin-card-funding',
  imports: [ReactiveFormsModule, CommonModule, PaginationComponent],
  templateUrl: './admin-card-funding.component.html',
})
export class AdminCardFundingComponent {
  private fb = inject(FormBuilder);
  private cards = inject(AdminCardService);
  private toast = inject(ToastrService);
  private destroyRef = inject(DestroyRef);

  rows = signal<InfiniFundingHistoryItem[]>([]);
  page = signal(1);
  pageSize = signal(15);
  totalItems = signal(0);

  searchForm = this.fb.group(
    {
      username: [''],
      last4: [''],
      type: [null as InfiniFundingType | null],
      status: [null as InfiniOrderStatus | null],
      fromTime: [null as string | null],
      toTime: [null as string | null],
    },
    { validators: dateRangeValidator },
  );
  private filters: AdminFundingFilters = {};

  ngOnInit() {
    this.load();
  }

  onSearch() {
    if (this.searchForm.invalid) return;
    const f = this.searchForm.getRawValue();
    this.filters = {
      username: f.username?.trim() || undefined,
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
    this.searchForm.reset({ username: '', last4: '' });
    this.filters = {};
    this.page.set(1);
    this.load();
  }

  onPageChange(page: number) {
    this.page.set(page);
    this.load();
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
