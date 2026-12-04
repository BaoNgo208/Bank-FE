export interface DepositConfigResponse {
  available_balance: number;
  fee_percent: number;
  min_amount: number;
  max_amount: number;
}

export enum Stablecoin {
  USDT = 'USDT',
  USDC = 'USDC',
  USD = 'USD',
}

export enum CryptoNetwork {
  TRC20 = 'TRC20',
  BEP20 = 'BEP20',
  BASE = 'BASE',
}

export interface CreateWalletExternalAddressRequest {
  currency: Stablecoin;
  network: CryptoNetwork;
  address: string;
}

// The user picks what to send; no wallet address is needed to top up.
export interface DepositPreviewRequest {
  amount: number;
  currency: Stablecoin;
  network: CryptoNetwork;
}

export interface DepositPreviewResponse {
  network: string;
  address: string;
  amount: number;
  fee: number;
  expected_amount: number;
  currency: Stablecoin;
}

export interface CreateDepositOrderRequest {
  amount: number;
  currency: Stablecoin;
  network: CryptoNetwork;
}

export interface CreateDepositOrderResponse {
  order_no: string;
  currency: Stablecoin;
  network: string;
  address: string;
  amount: number;
  fee: number;
  expected_amount: number;
  status: string;
}

export interface DepositOrderListResponse {
  order_no: string;
  currency: Stablecoin;
  network: string;
  address: string;
  amount: number;
  expected_amount: number;
  status: string;
  admin_note: string | null;
  has_proof: boolean;
  created_at: string;
}

export interface DepositOrderPageResponse {
  items: DepositOrderListResponse[];
  page: number;
  size: number;
  total_size: number;
  has_next: boolean;
}

export enum WithdrawOrderStatus {
  PENDING_OTP = 'PENDING_OTP',
  PENDING_ADMIN = 'PENDING_ADMIN',
  // PROCESSING = 'PROCESSING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  // CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
}

export interface CreateWithdrawOrderResponse {
  order_no: string;
  amount: string;
  status: WithdrawOrderStatus;
}

export interface CreateWithdrawOrderRequest {
  amount: number;
}

export interface ConfirmWithdrawOtpRequest {
  orderNo: string;
  otp: string;
}

export enum CardBrand {
  VISA = 'VISA',
  MASTERCARD = 'MASTERCARD',
  AMEX = 'AMEX',
  DISCOVER = 'DISCOVER',
  JCB = 'JCB',
  UNKNOWN = 'UNKNOWN',
}

export enum CardStatus {
  ACTIVE = 'ACTIVE',
  BLOCKED = 'BLOCKED',
  CANCELED = 'CANCELED',
}

export interface CardListResponse {
  id: number;
  masked_card: string;
  brand: CardBrand;
  name: string;
  currency: string;
  status: CardStatus;
  remaining_amount: number;
  created_at: string;
  note: string;
}

export interface CardPageResponse {
  items: CardListResponse[];
  page: number;
  size: number;
  total_size: number;
  has_next: boolean;
}

export interface BalanceResponse {
  wallet_balance: number;
  card_balance: number;
}

export interface DashboardResponse {
  user_id: number;
  total_balance: number;
  available_balance: number;
  frozen_balance: number;
  allocated_balance: number;
  card_opening_limit: number;
  activated_card_count: number;
}

export interface WithdrawDashboardResponse {
  total_amount: string;
  success_count: number;
  failed_count: number;
}

export interface WithdrawSummaryResponse {
  wallet_id: number;
  balance: string;
  minimum_withdrawal_amount: string;
  withdraw_currency: Stablecoin | null;
  network: string | null;
  address: string | null;
}

/** What the user still has to do before applying for a card. */
export interface WalletOnboardingResponse {
  address_configured: boolean;
  deposit_completed: boolean;
  deposit_pending: boolean;
  can_apply_card: boolean;
}
