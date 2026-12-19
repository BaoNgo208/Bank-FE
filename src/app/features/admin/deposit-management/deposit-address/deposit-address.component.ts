import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { finalize } from 'rxjs';
import { PaginationComponent } from '../../../../shared/components/pagination/pagination.component';
import { AssignedDepositAddress, CryptoNetwork, Stablecoin } from '../../../wallet/types/wallet.type';
import { DepositAdressFacade } from '../facades/deposit-address.facade';
import { UserDepositAddressResponse } from '../type/deposit-management.type';

type AssignedFilter = '' | 'true' | 'false';

// The networks the backend accepts for each currency.
const NETWORKS: Record<string, CryptoNetwork[]> = {
  [Stablecoin.USDT]: [CryptoNetwork.TRC20, CryptoNetwork.BEP20],
  [Stablecoin.USDC]: [CryptoNetwork.BASE, CryptoNetwork.BEP20],
};

const MAX_ADDRESSES = 2;

// Every currency and network pair the backend accepts, used to pick a default for a new row.
const PAIRS: { currency: Stablecoin; network: CryptoNetwork }[] = [
  { currency: Stablecoin.USDT, network: CryptoNetwork.TRC20 },
  { currency: Stablecoin.USDT, network: CryptoNetwork.BEP20 },
  { currency: Stablecoin.USDC, network: CryptoNetwork.BASE },
  { currency: Stablecoin.USDC, network: CryptoNetwork.BEP20 },
];

type AddressRow = FormGroup<{
  currency: FormControl<Stablecoin>;
  network: FormControl<CryptoNetwork>;
  address: FormControl<string>;
}>;

@Component({
  selector: 'app-deposit-address-component',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, PaginationComponent],
  templateUrl: './deposit-address.component.html',
})
export class DepositAddressComponent implements OnInit {
  private fb = inject(FormBuilder);
  private facade = inject(DepositAdressFacade);
  private toast = inject(ToastrService);

  readonly Stablecoin = Stablecoin;

  users = signal<UserDepositAddressResponse[]>([]);
  total = signal(0);
  loading = signal(true);
  saving = signal(false);

  page = 1;
  pageSize = 10;
  keyword = '';
  assigned: AssignedFilter = '';

  /** The user whose addresses are being entered or edited. */
  editing = signal<UserDepositAddressResponse | null>(null);

  /** One or two rows; each is a currency, a network and a wallet address. */
  addresses = this.fb.array<AddressRow>([]);
  form = this.fb.group({ addresses: this.addresses });

  readonly maxAddresses = MAX_ADDRESSES;

  networksFor(currency: Stablecoin): CryptoNetwork[] {
    return NETWORKS[currency] ?? [];
  }

  /** True when two rows use the same currency and network. */
  get hasDuplicate(): boolean {
    const keys = this.addresses.getRawValue().map((row) => `${row.currency}:${row.network}`);
    return new Set(keys).size < keys.length;
  }

  ngOnInit() {
    this.load();
  }

  private createRow(value?: Partial<AssignedDepositAddress>): AddressRow {
    const row = this.fb.nonNullable.group({
      currency: [(value?.currency ?? Stablecoin.USDT) as Stablecoin, Validators.required],
      network: [(value?.network ?? CryptoNetwork.TRC20) as CryptoNetwork, Validators.required],
      address: [value?.address ?? '', [Validators.required, Validators.maxLength(255)]],
    });
    // Keep the network valid for the chosen currency.
    row.controls.currency.valueChanges.subscribe((currency) => {
      const networks = this.networksFor(currency);
      if (!networks.includes(row.controls.network.value)) {
        row.controls.network.setValue(networks[0]);
      }
    });
    return row;
  }

  load() {
    this.loading.set(true);
    const assigned = this.assigned === '' ? undefined : this.assigned === 'true';
    this.facade
      .getUsers(this.page - 1, this.pageSize, this.keyword.trim() || undefined, assigned)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.users.set(res.data.items);
          this.total.set(res.data.total_size);
        },
        error: (err) => this.toast.error(err?.error?.message || 'Unable to load users'),
      });
  }

  search() {
    this.page = 1;
    this.load();
  }

  onPageChange(page: number) {
    this.page = page;
    this.load();
  }

  onPageSizeChange(size: number) {
    this.pageSize = size;
    this.page = 1;
    this.load();
  }

  openEditor(user: UserDepositAddressResponse) {
    this.addresses.clear();
    const current = user.deposit_addresses;
    if (current.length === 0) {
      this.addresses.push(this.createRow());
    } else {
      current.forEach((address) => this.addresses.push(this.createRow(address)));
    }
    this.editing.set(user);
  }

  addSecondAddress() {
    if (this.addresses.length >= MAX_ADDRESSES) return;
    // Start from a pair the first row does not use yet.
    const used = new Set(this.addresses.getRawValue().map((row) => `${row.currency}:${row.network}`));
    const pair = PAIRS.find((p) => !used.has(`${p.currency}:${p.network}`));
    this.addresses.push(this.createRow(pair));
  }

  removeAddress(index: number) {
    if (this.addresses.length <= 1) return;
    this.addresses.removeAt(index);
  }

  /** The most recent change among a user's addresses. */
  lastUpdated(user: UserDepositAddressResponse): string | null {
    const dates = user.deposit_addresses.map((a) => a.updated_at).filter((d): d is string => !!d);
    return dates.length ? dates.reduce((a, b) => (a > b ? a : b)) : null;
  }

  closeEditor() {
    if (this.saving()) return;
    this.editing.set(null);
  }

  save() {
    const user = this.editing();
    const rows = this.addresses.getRawValue().map((row) => ({ ...row, address: row.address.trim() }));
    if (!user || this.form.invalid || rows.some((row) => !row.address) || this.hasDuplicate || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.facade
      .saveUserAddress(user.user_id, { addresses: rows })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (res) => {
          this.users.update((list) => list.map((item) => (item.user_id === user.user_id ? res.data : item)));
          this.toast.success(user.deposit_addresses.length ? 'Deposit addresses updated' : 'Deposit addresses added');
          this.editing.set(null);
        },
        error: (err) => this.toast.error(err?.error?.message || 'Unable to save the addresses'),
      });
  }

  copy(address: string) {
    navigator.clipboard.writeText(address);
    this.toast.success('Address copied');
  }
}
