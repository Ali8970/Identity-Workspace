import { Component } from '@angular/core';
import { Skeleton, SkeletonHost, times } from '../../../../shared/ui/skeleton/skeleton';

/** Mirrors the package choice: the cards' list, each with a name, a price and its applications. */
@Component({
  selector: 'app-subscription-packages-skeleton',
  imports: [Skeleton],
  host: { class: 'ui-skeleton-stack' },
  template: `
    <span class="visually-hidden">{{ label() }}</span>

    <div class="auth-package-list" aria-hidden="true">
      @for (card of cards; track card) {
        <div class="auth-package-card">
          <app-skeleton variant="icon" />
          <span class="ui-skeleton-col">
            <app-skeleton variant="title" width="9rem" />
            <app-skeleton variant="text" width="6rem" />
            <app-skeleton variant="text" width="12rem" />
            <div class="ui-skeleton-inline">
              <app-skeleton variant="pill" width="4rem" />
              <app-skeleton variant="pill" width="3.5rem" />
            </div>
          </span>
        </div>
      }
    </div>
  `,
})
export class SubscriptionPackagesSkeleton extends SkeletonHost {
  protected readonly cards = times(3);
}
