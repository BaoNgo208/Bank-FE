import { TestBed } from '@angular/core/testing';
import { MonthPickerComponent } from './month-picker.component';

describe('MonthPickerComponent', () => {
  function create(value: string) {
    const fixture = TestBed.createComponent(MonthPickerComponent);
    fixture.componentRef.setInput('value', value);
    fixture.componentRef.setInput('max', '2026-11');
    const picked: string[] = [];
    fixture.componentInstance.changed.subscribe((month) => picked.push(month));
    return { component: fixture.componentInstance, picked };
  }

  it('shows the month in English', () => {
    expect(create('2026-11').component.label()).toBe('November 2026');
  });

  it('crosses years and never goes past the latest month', () => {
    const { component, picked } = create('2026-01');
    component.shift(-1);
    component.choose('2026-12');
    expect(picked).toEqual(['2025-12']);
  });
});
