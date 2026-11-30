import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { finalize } from 'rxjs';
import Swal from 'sweetalert2';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { dateRangeValidator } from '../../../utils/form-validator.util';
import { toUtcEndOfDay, toUtcStartOfDay } from '../../../utils/utc.util';
import { CardStatus } from '../../wallet/types/wallet.type';
import { AdminCardService } from './services/admin-card.service';
import { AdminCardListResponse } from './types/admin-card.type';

@Component({
  selector: 'app-card-management-commponent',
  imports: [ReactiveFormsModule, CommonModule, PaginationComponent],
  templateUrl: './card-management.component.html',
})
export class CardManagementComponent {
  private fb = inject(FormBuilder);
  private toast = inject(ToastrService);
  private adminCards = inject(AdminCardService);
  private destroyRef = inject(DestroyRef);

  readonly CardStatus = CardStatus;

  cards = signal<AdminCardListResponse[]>([]);
  cardPage = signal(1);
  cardPageSize = signal(15);
  totalCards = signal(0);
  isLoading = signal(false);

  searchForm = this.fb.group(
    {
      cardNumber: [''],
      cardName: [''],
      username: [''],
      status: [null as CardStatus | null],
      fromTime: [null as string | null],
      toTime: [null as string | null],
    },
    { validators: dateRangeValidator },
  );
  private filters: Parameters<AdminCardService['getAdminCards']>[1] = {};

  ngOnInit() {
    this.load();
  }

  onSearch() {
    if (this.searchForm.invalid) return;
    const f = this.searchForm.getRawValue();
    this.filters = {
      cardNumber: f.cardNumber?.trim() || undefined,
      cardName: f.cardName?.trim() || undefined,
      username: f.username?.trim() || undefined,
      status: f.status ?? undefined,
      fromTime: toUtcStartOfDay(f.fromTime),
      toTime: toUtcEndOfDay(f.toTime),
    };
    this.cardPage.set(1);
    this.load();
  }

  onReset() {
    this.searchForm.reset({ cardNumber: '', cardName: '', username: '' });
    this.filters = {};
    this.cardPage.set(1);
    this.load();
  }

  onCardPageChange(page: number) {
    this.cardPage.set(page);
    this.load();
  }

  /** An admin may also take over a lock made by the owner, so that the owner cannot release it. */
  canTakeOver(card: AdminCardListResponse): boolean {
    return card.status === CardStatus.BLOCKED && !!card.locked_by && card.locked_by !== 'ADMIN';
  }

  async changeLock(card: AdminCardListResponse, lock: boolean) {
    if (this.isLoading()) return;
    const answer = await Swal.fire({
      icon: 'warning',
      title: lock ? 'Lock this card?' : 'Unlock this card?',
      text: `${card.masked_card} - ${card.username}`,
      showCancelButton: true,
      confirmButtonText: lock ? 'Lock' : 'Unlock',
    });
    if (!answer.isConfirmed) return;

    this.isLoading.set(true);
    (lock ? this.adminCards.lockCard(card.id) : this.adminCards.unlockCard(card.id))
      .pipe(
        finalize(() => {
          this.isLoading.set(false);
          this.load();
        }),
      )
      .subscribe({
        next: () => this.toast.success(lock ? 'Card locked' : 'Card unlocked'),
        error: (err) =>
          Swal.fire({
            icon: 'error',
            title: 'Error',
            text: err?.error?.message ?? 'Update card status failed',
          }),
      });
  }

  private load() {
    this.adminCards
      .getAdminCards(this.cardPage() - 1, this.filters)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.cards.set(res.data.items);
          this.totalCards.set(res.data.total_size);
          this.cardPageSize.set(res.data.size);
        },
        error: (err) => this.toast.error(err?.error?.message ?? 'Unable to load cards'),
      });
  }
}
