import { Component, computed, inject, signal } from '@angular/core';
import { ExternalAddressModalComponent } from '../../features/wallet/components/external-address-modal.component';
import { WalletAccessService } from '../../features/wallet/services/wallet-access.service';
import { RouterOutlet } from '@angular/router';
import { SidebarComponent } from '../../shared/components/side-bar/sidebar.component';
import { NavigationComponent } from '../../shared/components/nav/navigation.component';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-main-layout',
  imports: [
    RouterOutlet,
    SidebarComponent,
    NavigationComponent,
    CommonModule,
    ExternalAddressModalComponent,
  ],
  templateUrl: './main-layout.component.html',
})
export class MainLayout {
  private walletAccess = inject(WalletAccessService);

  sidebarOpen = signal(false);
  private addressDismissed = signal(false);

  /** Shown on entry while the user has no wallet address. */
  askForAddress = computed(
    () => this.walletAccess.configured() === false && !this.addressDismissed(),
  );

  ngOnInit() {
    // Forced: the cached value may belong to a previously signed-in user.
    this.walletAccess.checkConfigured(true).subscribe({ error: () => {} });
  }

  dismissAddress() {
    this.addressDismissed.set(true);
  }

  toggleSidebar() {
    this.sidebarOpen.update((v) => !v);
  }

  closeSidebar() {
    this.sidebarOpen.set(false);
  }
}
