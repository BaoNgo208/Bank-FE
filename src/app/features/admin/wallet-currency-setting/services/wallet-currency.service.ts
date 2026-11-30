import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../../../../core/auth/auth.request';
import { BaseApiService } from '../../../../core/http/base-api.service';
import { UpdateWalletSettingsRequest, WalletSettings } from '../types/wallet-currency.type';

@Injectable({
  providedIn: 'root',
})
export class WalletCurrencySettingService extends BaseApiService {
  protected override resource = 'admin/wallet-settings';

  getSettings(): Observable<ApiResponse<WalletSettings>> {
    return this.get('');
  }

  updateSettings(request: UpdateWalletSettingsRequest): Observable<ApiResponse<WalletSettings>> {
    return this.put('', request);
  }
}
