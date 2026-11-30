/** The single set of wallet fees and limits (GET/PUT admin/wallet-settings). */
export interface WalletSettings {
  id: number;
  deposit_fee_percent: number;
  min_deposit_amount: number;
  min_withdraw_amount: number;
  min_card_funding_amount: number;
  status: string;
}

export type UpdateWalletSettingsRequest = Omit<WalletSettings, 'id' | 'status'>;
