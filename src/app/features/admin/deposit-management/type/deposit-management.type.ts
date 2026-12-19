import { AssignedDepositAddress, CryptoNetwork, Stablecoin } from '../../../wallet/types/wallet.type';

export interface DepositAddressInput {
  currency: Stablecoin;
  network: CryptoNetwork;
  address: string;
}

/** Body of PUT admin/deposit-addresses/users/{userId}: the user's whole set, one or two addresses. */
export interface SaveUserDepositAddressRequest {
  addresses: DepositAddressInput[];
}

export interface UserDepositAddressResponse {
  user_id: number;
  username: string;
  email: string;
  status: string | null;
  /** Empty until an admin enters an address for this user; at most two. */
  deposit_addresses: AssignedDepositAddress[];
}

export interface UserDepositAddressPageResponse {
  items: UserDepositAddressResponse[];
  page: number;
  size: number;
  total_size: number;
  has_next: boolean;
}

export interface CreateDepositSettingsRequest {
  currency: Stablecoin;
  fee_percent: number;
  min_amount: number;
  max_amount?: number;
}

export interface DepositSettingsResponse {
  id: number;
  currency: Stablecoin;
  fee_percent: number;
  min_amount: number;
  max_amount: number | null;
  status: string;
}
