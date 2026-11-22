import { Component } from '@angular/core';
import { Skeleton, SkeletonHost } from '../../../../shared/ui/skeleton/skeleton';
import { SkeletonPanel } from '../../../../shared/ui/skeleton/skeleton-blocks';

/** Mirrors the Subscription page: the current package above the renewal panel. */
@Component({
  selector: 'app-subscription-skeleton',
  imports: [Skeleton, SkeletonPanel],
  host: { class: 'ui-skeleton-stack' },
  template: `
    <span class="visually-hidden">{{ label() }}</span>

    <div class="flex flex-col gap-4">
      <app-skeleton-panel titleWidth="8rem">
        <div class="flex flex-col gap-3">
          <div class="ui-skeleton-inline">
            <app-skeleton variant="title" width="10rem" />
            <app-skeleton variant="pill" width="4rem" />
          </div>
          <div class="grid grid-cols-4 gap-4 max-w1024:grid-cols-2 max-w480:grid-cols-1">
            <app-skeleton variant="text" width="6rem" />
            <app-skeleton variant="text" width="6rem" />
            <app-skeleton variant="text" width="7rem" />
            <app-skeleton variant="text" width="9rem" />
          </div>
          <app-skeleton variant="block" width="100%" height="0.5rem" />
        </div>
      </app-skeleton-panel>

      <app-skeleton-panel titleWidth="9rem" leadWidth="18rem">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <span class="ui-skeleton-col">
            <app-skeleton variant="text" width="9rem" />
            <app-skeleton variant="title" width="7rem" />
          </span>
          <app-skeleton variant="button" width="10rem" />
        </div>
      </app-skeleton-panel>
    </div>
  `,
})
export class SubscriptionSkeleton extends SkeletonHost {}
