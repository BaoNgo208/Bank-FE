import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { finalize, Subscription } from 'rxjs';
import Swal from 'sweetalert2';
import {
  OrderReviewService,
  ProviderCheck,
  ReviewDecision,
  ReviewOrder,
} from './order-review.service';

const TYPE_LABELS = { CREATE: 'NEW CARD', TOP_UP: 'TOP UP', REDEEM: 'WITHDRAW' };

@Component({
  selector: 'app-order-review',
  imports: [CommonModule, FormsModule],
  templateUrl: './order-review.component.html',
})
export class OrderReviewComponent {
  private service = inject(OrderReviewService);
  private toast = inject(ToastrService);
  private checkRequest?: Subscription;

  readonly labels = TYPE_LABELS;

  orders = signal<ReviewOrder[]>([]);
  loading = signal(true);
  selected = signal<ReviewOrder | null>(null);
  provider = signal<ProviderCheck | null>(null);
  checkError = signal<string | null>(null);
  saving = signal(false);

  note = '';
  txId = '';

  ngOnInit() {
    this.load();
  }

  load() {
    this.loading.set(true);
    this.service
      .getOrders()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => this.orders.set(res.data),
        error: (err) => this.toast.error(err?.error?.message || 'Unable to load orders'),
      });
  }

  open(order: ReviewOrder) {
    this.selected.set(order);
    this.note = '';
    this.txId = '';
    this.check();
  }

  close() {
    if (this.saving()) return;
    this.checkRequest?.unsubscribe();
    this.selected.set(null);
  }

  /** Reads the current state from the card provider. */
  check() {
    const order = this.selected();
    if (!order) return;
    this.checkRequest?.unsubscribe();
    this.provider.set(null);
    this.checkError.set(null);
    this.checkRequest = this.service.check(order).subscribe({
      next: (res) => this.provider.set(res.data),
      error: (err) => this.checkError.set(err?.error?.message || 'Unable to check with Infini'),
    });
  }

  effect(order: ReviewOrder, decision: ReviewDecision): string {
    const amount = `${order.amount} USD`;
    if (decision === 'COMPLETED') {
      if (order.type === 'CREATE') {
        const balance = this.provider()?.provider_balance;
        return `The card is added to the user with ${balance} USD. The held ${order.held_amount} USD is charged.`;
      }
      return order.type === 'TOP_UP'
        ? `The held ${amount} moves to the card.`
        : `${amount} moves from the card to the wallet.`;
    }
    if (order.type === 'REDEEM') return 'No money moves in the wallet.';
    return `The held ${order.held_amount} USD returns to the user wallet.`;
  }

  /** What still blocks a decision; empty when it can be sent. */
  blocker(decision: ReviewDecision): string {
    const order = this.selected();
    const provider = this.provider();
    if (!order || !provider) return 'Waiting for the Infini check';
    if (decision === 'COMPLETED' && !provider.can_complete) return 'Infini does not show a usable card';
    if (decision === 'FAILED' && !provider.can_release) return 'The card may exist at Infini';
    if (this.note.trim().length < 5) return 'Write a note first';
    if (decision === 'COMPLETED' && order.kind === 'FUNDING' && !this.txId.trim()) {
      return 'Enter the Infini transaction ID';
    }
    return '';
  }

  async resolve(decision: ReviewDecision) {
    const order = this.selected();
    if (!order || this.blocker(decision) || this.saving()) return;
    const answer = await Swal.fire({
      icon: 'warning',
      title: decision === 'COMPLETED' ? 'Mark as completed?' : 'Mark as failed?',
      text: `${this.effect(order, decision)} This cannot be undone.`,
      showCancelButton: true,
      confirmButtonText: 'Confirm',
      confirmButtonColor: '#dc2626',
    });
    if (!answer.isConfirmed) return;

    this.saving.set(true);
    this.service
      .resolve(order, {
        decision,
        note: this.note.trim(),
        provider_tx_id: this.txId.trim() || undefined,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toast.success('Order resolved');
          this.selected.set(null);
          this.load();
        },
        error: (err) => {
          this.toast.error(err?.error?.message || 'Unable to resolve the order');
          this.load();
        },
      });
  }
}
