import { CommonModule } from '@angular/common';
import { Component, input } from '@angular/core';
import { InfiniTransaction } from '../../../wallet/types/infini-card.type';

// Money leaving the card (-) or returning to it (+); other types are shown without a sign.
const OUTGOING = ['consume', 'redeem'];
const INCOMING = ['refund', 'reversal', 'top_up'];

@Component({
  selector: 'app-transaction-table',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './transaction-table.component.html',
})
export class TransactionTableComponent {
  rows = input.required<InfiniTransaction[]>();
  showUser = input(false);

  label(value: string): string {
    return value.replace(/_/g, ' ').toUpperCase();
  }

  sign(row: InfiniTransaction): string {
    if (row.status === 'failed') return '';
    if (OUTGOING.includes(row.type)) return '-';
    return INCOMING.includes(row.type) ? '+' : '';
  }
}
