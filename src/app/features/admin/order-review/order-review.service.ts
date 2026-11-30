import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../../../core/auth/auth.request';
import { BaseApiService } from '../../../core/http/base-api.service';

export type ReviewDecision = 'COMPLETED' | 'FAILED';

export interface ReviewOrder {
  kind: 'CREATION' | 'FUNDING';
  type: 'CREATE' | 'TOP_UP' | 'REDEEM';
  request_id: string;
  user_id: number;
  username: string;
  amount: number;
  held_amount: number;
  reason: string | null;
  card_name: string | null;
  masked_card: string | null;
  created_at: string;
}

export interface ProviderCheck {
  card_found: boolean;
  card_status: string | null;
  provider_balance: number | null;
  local_balance: number | null;
  can_complete: boolean;
  can_release: boolean;
}

export interface ResolveRequest {
  decision: ReviewDecision;
  note: string;
  provider_tx_id?: string;
}

@Injectable({ providedIn: 'root' })
export class OrderReviewService extends BaseApiService {
  protected override resource = 'admin/infini-orders';

  getOrders(): Observable<ApiResponse<ReviewOrder[]>> {
    return this.get('/review');
  }

  check(order: ReviewOrder): Observable<ApiResponse<ProviderCheck>> {
    return this.get(`/review/${order.kind}/${order.request_id}/check`);
  }

  resolve(order: ReviewOrder, request: ResolveRequest): Observable<ApiResponse<void>> {
    return this.post(`/review/${order.kind}/${order.request_id}/resolve`, request);
  }
}
