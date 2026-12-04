import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-admin-auth-page',
  imports: [RouterOutlet, RouterLink],
  templateUrl: './admin-auth.page.html',
})
export class AdminAuthPage {}
