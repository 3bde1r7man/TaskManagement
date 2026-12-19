import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="empty panel">
        <h2>Page not found</h2>
        <p>That address doesn’t lead anywhere in this app.</p>
        <a class="btn btn-primary" routerLink="/dashboard">Go to dashboard</a>
      </div>
    </div>
  `,
})
export class NotFound {}
