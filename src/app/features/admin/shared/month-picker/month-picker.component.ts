import { CommonModule } from '@angular/common';
import {
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

/** 'yyyy-MM' of a date in local time. */
export function toMonth(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function toDate(month: string): Date {
  const [year, index] = month.split('-').map(Number);
  return new Date(year, index - 1, 1);
}

/** 'November 2026' for '2026-11', in English whatever the browser language is. */
export function monthName(month: string): string {
  return toDate(month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

/**
 * Month chooser. The native month input follows the browser language, so it is not used.
 */
@Component({
  selector: 'app-month-picker',
  imports: [CommonModule],
  templateUrl: './month-picker.component.html',
})
export class MonthPickerComponent {
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Selected month as 'yyyy-MM'. */
  value = input.required<string>();
  /** Latest month that can be chosen. */
  max = input.required<string>();
  changed = output<string>();

  readonly months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];

  open = signal(false);
  /** Year shown in the open panel. */
  year = signal(0);
  label = computed(() => monthName(this.value()));
  maxYear = computed(() => toDate(this.max()).getFullYear());

  toggle() {
    this.year.set(toDate(this.value()).getFullYear());
    this.open.update((open) => !open);
  }

  keyOf(index: number): string {
    return toMonth(new Date(this.year(), index, 1));
  }

  shift(step: number) {
    const date = toDate(this.value());
    this.choose(toMonth(new Date(date.getFullYear(), date.getMonth() + step, 1)));
  }

  choose(month: string) {
    if (month > this.max()) return;
    this.open.set(false);
    if (month !== this.value()) this.changed.emit(month);
  }

  @HostListener('document:click', ['$event'])
  closeOnOutsideClick(event: Event) {
    if (!this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }

  @HostListener('document:keydown.escape')
  close() {
    this.open.set(false);
  }
}
