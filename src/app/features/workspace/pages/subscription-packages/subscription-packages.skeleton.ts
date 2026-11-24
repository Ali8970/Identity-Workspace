import { Component } from '@angular/core';
import { Skeleton, SkeletonHost, times } from '../../../../shared/ui/skeleton/skeleton';

/** Mirrors the package comparison: a row of cards, each with a name, a price and a few lines. */
@Component({
  selector: 'app-subscription-packages-skeleton',
  imports: [Skeleton],
  host: { class: 'ui-skeleton-stack' },
  template: `
    <span class="visually-hidden">{{ label() }}</span>

    <div
      class="grid grid-cols-3 items-stretch gap-4 max-w1024:grid-cols-2 max-w768:grid-cols-1"
      aria-hidden="true"
    >
      @for (card of cards; track card) {
        <div
          class="flex flex-col gap-3 rounded-[10px] border-[1.468px] border-solid border-border-button bg-surface p-4 shadow-shell-card"
        >
          <app-skeleton variant="pill" width="6.5rem" />
          <app-skeleton variant="title" width="8rem" />
          <app-skeleton variant="block" width="7.5rem" height="1.75rem" />
          <app-skeleton variant="text" width="10rem" />
          <div class="ui-skeleton-inline">
            <app-skeleton variant="pill" width="4rem" />
            <app-skeleton variant="pill" width="3.5rem" />
          </div>
          <app-skeleton variant="text" width="100%" />
          <app-skeleton variant="text" width="80%" />
        </div>
      }
    </div>
  `,
})
export class SubscriptionPackagesSkeleton extends SkeletonHost {
  protected readonly cards = times(3);
}
