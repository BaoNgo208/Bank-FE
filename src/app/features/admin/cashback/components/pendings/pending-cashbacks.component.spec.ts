import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { CashbackService } from '../../services/cashback.service';
import { PendingCashbacksComponent } from './pending-cashbacks.component';

describe('PendingCashbacksComponent', () => {
  const row = (user_id: number, cashback_amount: string) => ({
    user_id,
    display_name: 'user' + user_id,
    cashback_amount,
    total_spent: '100',
  });
  const service = {
    getPendingCashback: vi.fn(() =>
      of({ data: { items: [row(1, '2.5'), row(2, '4')], total_size: 2, size: 15 } }),
    ),
    approveCashbackBatch: vi.fn(() => of({})),
    rejectCashbackBatch: vi.fn(() => of({})),
  };

  function create() {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: CashbackService, useValue: service }],
    });
    const component = TestBed.createComponent(PendingCashbacksComponent).componentInstance;
    component.ngOnInit();
    return component;
  }

  it('adds up the selected cashback', () => {
    const component = create();
    component.toggleAll(true);
    expect(component.selectedCount()).toBe(2);
    expect(component.selectedAmount()).toBe(6.5);
  });

  it('never carries a selection into another month', () => {
    const component = create();
    component.toggleAll(true);
    component.changeMonth('2020-01');
    expect(component.selectedCount()).toBe(0);
    component.open('approve');
    component.submit();
    expect(service.approveCashbackBatch).not.toHaveBeenCalled();
  });
});
