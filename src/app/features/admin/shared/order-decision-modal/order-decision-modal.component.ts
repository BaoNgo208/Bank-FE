import { CommonModule } from '@angular/common';
import { Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ImagePreviewComponent } from '../image-preview/image-preview.component';

export interface OrderDetail {
  label: string;
  value: string;
  /** Addresses: shown in full, in a fixed-width font. */
  mono?: boolean;
  strong?: boolean;
}

/** The single window in which an admin approves or rejects an order. */
@Component({
  selector: 'app-order-decision-modal',
  imports: [CommonModule, FormsModule, ImagePreviewComponent],
  templateUrl: './order-decision-modal.component.html',
})
export class OrderDecisionModalComponent {
  title = input.required<string>();
  effect = input.required<string>();
  approve = input.required<boolean>();
  details = input.required<OrderDetail[]>();
  /** null: the order has no proof images at all; empty array: none were uploaded. */
  images = input<string[] | null>(null);
  saving = input(false);

  confirmed = output<string>();
  cancelled = output<void>();

  note = '';
  preview = signal<string | null>(null);

  confirm() {
    if (!this.saving()) this.confirmed.emit(this.note.trim());
  }

  cancel() {
    if (!this.saving()) this.cancelled.emit();
  }
}
