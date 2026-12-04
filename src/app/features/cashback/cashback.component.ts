import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { CashbackService } from './services/cashback.service';
import { CashbackStore } from './stores/cashback.store';
import { CashbackModalComponent } from './components/modal/cashback-modal.component';
import { CashbackHistoryComponent } from './components/cashback-history-table/cashback-history.componet';
import { CashbackDashboardResponse } from './types/type';

@Component({
  selector: 'app-cashback-component',
  standalone: true,
  imports: [CommonModule, CashbackModalComponent, CashbackHistoryComponent],
  templateUrl: './cashback.component.html',
})
export class CashbackComponent {
  private cashbackService = inject(CashbackService);

  protected cashbackStore = inject(CashbackStore);
  protected cashbackDashboard = signal<CashbackDashboardResponse | null>(null);

  protected totalSpent = computed(() => this.cashbackDashboard()?.total_spent ?? 0);
  protected tiers = computed(() => this.cashbackDashboard()?.tiers ?? []);

  /** The server decides the tier and the rate (minimum included, maximum excluded). */
  protected currentPercent = computed(() => Number(this.cashbackDashboard()?.current_percent ?? 0));

  protected nextTier = computed(() => {
    const spent = Number(this.totalSpent());
    return this.tiers().find((tier) => spent < Number(tier.min_spent)) ?? null;
  });

  /** How far the spend is between the previous tier's start and the next one's. */
  protected progressToNext = computed(() => {
    const next = this.nextTier();
    if (!next) return 100;
    const spent = Number(this.totalSpent());
    const index = this.tiers().indexOf(next);
    const from = index > 0 ? Number(this.tiers()[index - 1].min_spent) : 0;
    const range = Number(next.min_spent) - from;
    return range > 0 ? Math.max(0, Math.min(100, ((spent - from) / range) * 100)) : 0;
  });

  ngOnInit() {
    this.cashbackService.getDashboard().subscribe({
      next: (res) => {
        this.cashbackDashboard.set(res.data);
      },
    });
  }
}
