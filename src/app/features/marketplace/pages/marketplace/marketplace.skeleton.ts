import { NgTemplateOutlet } from '@angular/common';
import { Component } from '@angular/core';
import { Skeleton, SkeletonHost, times } from '../../../../shared/ui/skeleton/skeleton';

/** Mirrors the Marketplace below the search: featured row, filter chips, then the card grid. */
@Component({
  selector: 'app-marketplace-skeleton',
  imports: [Skeleton, NgTemplateOutlet],
  host: { class: 'ui-skeleton-stack' },
  template: `
    <span class="visually-hidden">{{ label() }}</span>

    <div class="flex flex-col gap-2">
      <app-skeleton variant="title" width="7rem" />
      <app-skeleton variant="text" width="16rem" />
    </div>
    <div class="grid grid-cols-3 gap-5 max-w1024:grid-cols-2 max-w768:grid-cols-1">
      @for (card of featured; track card) {
        <ng-container [ngTemplateOutlet]="cardShape" />
      }
    </div>

    <app-skeleton variant="block" width="22rem" height="2.5rem" />
    <div class="flex flex-wrap gap-2">
      @for (chip of chips; track chip) {
        <app-skeleton variant="pill" width="5.5rem" height="2rem" />
      }
    </div>

    <div class="grid grid-cols-3 gap-5 max-w1024:grid-cols-2 max-[640px]:grid-cols-1">
      @for (card of cards; track card) {
        <ng-container [ngTemplateOutlet]="cardShape" />
      }
    </div>

    <ng-template #cardShape>
      <article
        class="flex h-[330px] flex-col overflow-hidden rounded-2xl border-[1.468px] border-border-button bg-surface"
      >
        <app-skeleton variant="block" width="100%" height="92px" />
        <div class="flex flex-1 flex-col gap-3 p-5">
          <app-skeleton variant="block" width="4rem" height="4rem" />
          <app-skeleton variant="text" width="65%" />
          <app-skeleton variant="text" width="45%" />
          <app-skeleton variant="text" width="90%" />
          <div class="mt-auto flex items-end justify-between">
            <app-skeleton variant="text" width="6rem" />
            <app-skeleton variant="text" width="5rem" />
          </div>
        </div>
      </article>
    </ng-template>
  `,
})
export class MarketplaceSkeleton extends SkeletonHost {
  protected readonly featured = times(3);
  protected readonly chips = times(8);
  protected readonly cards = times(6);
}
