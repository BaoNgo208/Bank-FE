import { CardStatus } from '../../../wallet/types/wallet.type';

export interface AdminCardPageResponse {
  items: AdminCardListResponse[];
  page: number;
  size: number;
  total_size: number;
  has_next: boolean;
}

export interface AdminCardListResponse {
  id: number;
  user_id: number;
  username: string;
  masked_card: string;
  name: string;
  holder_name: string;
  note: string | null;
  currency: string;
  status: CardStatus;
  locked_by: 'USER' | 'ACCOUNT' | 'ADMIN' | null;
  remaining_amount: number;
  locked_amount: number;
  created_at: string;
}
