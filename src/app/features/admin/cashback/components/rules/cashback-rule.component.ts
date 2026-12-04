import {
  ChangeDetectorRef,
  Component,
  computed,
  HostListener,
  inject,
  signal,
} from '@angular/core';
import { CashbackService } from '../../services/cashback.service';
import { FormArray, FormBuilder, ReactiveFormsModule } from '@angular/forms';
import Swal from 'sweetalert2';
import { CashbackRuleResponse } from '../../types/type';
import { CommonModule } from '@angular/common';
import { CashbackModalComponent } from '../modals/cashback-modal.component';
import { CashbackStore } from '../../stores/cashback.store';

@Component({
  selector: 'app-cashback-rules-component',
  imports: [ReactiveFormsModule, CommonModule, CashbackModalComponent],
  templateUrl: './cashback-rule.component.html',
})
export class CashbackRuleComponent {
  private cashbackService = inject(CashbackService);
  private fb = inject(FormBuilder);
  private cd = inject(ChangeDetectorRef);

  protected cashbackStore = inject(CashbackStore);

  selectedRule = signal<any | null>(null);

  isUpdate = computed(() => !!this.selectedRule());

  cashbackPage = 1;
  cashbackPageSize = 10;
  cashbackTotalItems = 0;

  form = this.fb.group({
    rows: this.fb.array([]),
  });

  get rows(): FormArray {
    return this.form.get('rows') as FormArray;
  }

  openDropdownIndex: number | null = null;

  toggleDropdown(index: number) {
    this.openDropdownIndex = this.openDropdownIndex === index ? null : index;
  }

  onUpdate(index: number) {
    const row = this.rows.at(index).value;
    this.selectedRule.set(row);
    this.cashbackStore.isShowModal.set(true);
    this.cashbackStore.isShowModal.set(true);
    this.openDropdownIndex = null;
  }

  onCreate() {
    this.selectedRule.set(null);
    this.cashbackStore.isShowModal.set(true);
  }

  async confirmDelete(index: number) {
    const rule = this.rows.at(index).value;
    const answer = await Swal.fire({
      icon: 'warning',
      title: 'Delete this cashback rule?',
      text: `From ${rule.min_spent} USD: ${rule.cashback_percent}%`,
      showCancelButton: true,
      confirmButtonText: 'Delete',
      confirmButtonColor: '#dc2626',
    });
    if (answer.isConfirmed) this.onDelete(index);
  }

  onDelete(index: number) {
    const row = this.rows.at(index).value;
    this.cashbackService.deleteCashbackRule(row.id).subscribe({
      next: () => {
        this.rows.removeAt(index);
        this.cd.detectChanges();
      },
      error: (err) => {
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: err?.error?.message,
        });
      },
    });
    this.openDropdownIndex = null;
  }

  handleSubmit(form: any) {
    const rule = this.selectedRule();

    const request$ = rule
      ? this.cashbackService.updateCashbackRule(rule.id, form)
      : this.cashbackService.createCashbackRule(form);

    request$.subscribe({
      next: () => {
        this.cashbackStore.isShowModal.set(false);
        // Reloaded so the tiers stay in order of minimum spend.
        this.loadCashbackPage();
      },
      error: (err) => {
        // The window stays open so the values can be corrected.
        Swal.fire({
          icon: 'error',
          title: 'Unable to save the rule',
          text: err?.error?.message,
          confirmButtonColor: '#dc2626',
        });
      },
    });
  }

  @HostListener('document:click', ['$event'])
  handleClickOutside(event: Event) {
    this.openDropdownIndex = null;
  }

  ngOnInit() {
    this.loadCashbackPage();
  }

  private loadCashbackPage() {
    this.cashbackService.getCashbackRules().subscribe({
      next: (res) => {
        const content = res.data;
        this.rows.clear();
        content.forEach((item: CashbackRuleResponse) =>
          this.rows.push(this.fb.group({ ...item, selected: [false] })),
        );
        this.cd.detectChanges();
      },
      error: (err) => {
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: err?.error?.message,
          confirmButtonText: 'OK',
        });
      },
    });
  }
}
