import { CardStatus } from './wallet.type';

export type InfiniOrderStatus = 'PENDING' | 'REVIEW_REQUIRED' | 'SUCCEEDED' | 'FAILED';

export const isFinalStatus = (status: InfiniOrderStatus): boolean =>
  status === 'SUCCEEDED' || status === 'FAILED';

// ===== Creation =====
export interface CreateInfiniCardInput {
  name: string;
  amount: number;
  holderName: string;
  note?: string;
}

export interface CreateInfiniCardRequest extends CreateInfiniCardInput {
  requestId: string;
}

export interface CardCreationConfigResponse {
  min_amount: number;
  creation_fee: number;
  available_balance: number;
  max_amount: number;
  can_create: boolean;
  product_ids: number[];
}

export interface CardCreationResponse {
  request_id: string;
  status: InfiniOrderStatus;
  provider: string;
  card_id: number | null;
  amount: number;
  fee: number;
  total_debit: number;
}

// ===== Cards =====
export interface InfiniCardResponse {
  id: number;
  provider: string;
  product_id: number;
  masked_card: string;
  name: string;
  note: string | null;
  currency: string;
  status: CardStatus;
  // Missing on backends without Flyway V16.
  locked_by?: 'USER' | 'ACCOUNT' | 'ADMIN' | null;
  remaining_amount: number;
  created_at: string;
}

export interface InfiniCardPageResponse {
  items: InfiniCardResponse[];
  page: number;
  size: number;
  total_size: number;
  has_next: boolean;
}

// ===== Top-up / withdraw =====
export type InfiniFundingAction = 'topup' | 'withdraw';

export const INFINI_TOP_UP_MIN = 10;
export const INFINI_WITHDRAW_MIN = 0.01;
/** Balance that must stay on the card after a withdrawal. */
export const INFINI_MIN_CARD_BALANCE = 1;

export interface InfiniFundingRequest {
  requestId: string;
  amount: number;
}

export interface InfiniFundingResponse {
  request_id: string;
  type: 'TOP_UP' | 'REDEEM';
  status: InfiniOrderStatus;
  card_id: number;
  amount: number;
  card_balance: number | null;
  failure_reason?: 'TOP_UP_TOO_SMALL' | 'WITHDRAW_COOLDOWN' | null;
}

// ===== Search and history =====
export interface InfiniCardFilters {
  cardNumber?: string;
  cardName?: string;
  status?: CardStatus;
  fromTime?: string;
  toTime?: string;
}

export type InfiniFundingType = 'TOP_UP' | 'REDEEM';

export interface InfiniFundingHistoryFilters {
  last4?: string;
  type?: InfiniFundingType;
  status?: InfiniOrderStatus;
  fromTime?: string;
  toTime?: string;
}

export interface InfiniFundingHistoryItem {
  request_id: string;
  type: InfiniFundingType;
  status: InfiniOrderStatus;
  amount: number;
  card_id: number;
  card_name: string | null;
  masked_card: string;
  failure_reason: string | null;
  created_at: string;
  // Filled for admins only.
  user_id?: number;
  username?: string;
}

export interface InfiniFundingHistoryPage {
  items: InfiniFundingHistoryItem[];
  page: number;
  size: number;
  total_size: number;
  has_next: boolean;
}

// ===== Transactions (values follow the Infini webhook docs) =====
export const INFINI_TRANSACTION_TYPES = [
  'consume',
  'refund',
  'reversal',
  'clearing',
  'top_up',
  'redeem',
  'apply_card',
] as const;

export const INFINI_TRANSACTION_STATUSES = [
  'pending',
  'authorized',
  'completed',
  'failed',
] as const;

export interface InfiniTransactionFilters {
  last4?: string;
  merchant?: string;
  type?: string;
  status?: string;
  fromTime?: string;
  toTime?: string;
}

export interface InfiniTransaction {
  id: number;
  card_id: number;
  card_name: string | null;
  masked_card: string;
  type: string;
  status: string;
  amount: number;
  fee: number | null;
  currency: string | null;
  merchant: string | null;
  transaction_amount: number | null;
  transaction_currency: string | null;
  transaction_time: string | null;
  settled_at: string | null;
  user_id?: number;
  username?: string;
}

export interface InfiniTransactionPage {
  items: InfiniTransaction[];
  page: number;
  size: number;
  total_size: number;
  has_next: boolean;
}

export interface InfiniSyncResponse {
  synced: number;
  failed: number;
}
