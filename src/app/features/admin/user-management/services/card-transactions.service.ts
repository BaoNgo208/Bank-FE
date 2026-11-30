import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../../../../core/auth/auth.request';
import { BaseApiService } from '../../../../core/http/base-api.service';
import {
  InfiniTransactionFilters,
  InfiniTransactionPage,
} from '../../../wallet/types/infini-card.type';

@Injectable({
  providedIn: 'root',
})
export class CardTransactionsService extends BaseApiService {
  protected override resource = 'admin/infini-cards';

  getUserCardTransactions(
    userId: number,
    page: number = 0,
    filters: InfiniTransactionFilters = {},
  ): Observable<ApiResponse<InfiniTransactionPage>> {
    return this.get('/transactions', this.buildPageParams(page, undefined, { ...filters, userId }));
  }
}
