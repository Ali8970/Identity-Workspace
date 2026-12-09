import { NgTemplateOutlet } from '@angular/common';
import { Component } from '@angular/core';
import { Skeleton, SkeletonHost, times } from '../../../../shared/ui/skeleton/skeleton';

/** Mirrors the Marketplace: featured row, filter rows, then the card grid. */
@Component({
  selector: 'app-marketplace-skeleton',
  imports: [Skeleton, NgTemplateOutlet],
  host: { class: 'ui-skeleton-stack' },
  template: `
    <span class="visually-hidden">{{ label() }}</span>

    <app-skeleton variant="title" width="7rem" />
    <div class="grid grid-cols-3 gap-4 max-w1024:grid-cols-2 max-w768:grid-cols-1">
      @for (card of featured; track card) {
        <ng-container [ngTemplateOutlet]="cardShape" />
      }
    </div>

    <div class="flex flex-wrap gap-2">
      @for (chip of chips; track chip) {
        <app-skeleton variant="pill" width="5.5rem" height="2rem" />
      }
    </div>

    <div
      class="grid grid-cols-3 gap-4 min-[1440px]:grid-cols-4 max-w1024:grid-cols-2 max-[640px]:grid-cols-1"
    >
      @for (card of cards; track card) {
        <ng-container [ngTemplateOutlet]="cardShape" />
      }
    </div>

    <ng-template #cardShape>
      <article
        class="flex h-[200px] flex-col gap-3 rounded-2xl border-[1.468px] border-border-button bg-surface p-5"
      >
        <div class="flex items-center gap-3">
          <app-skeleton variant="block" width="3rem" height="3rem" />
          <div class="flex flex-1 flex-col gap-2">
            <app-skeleton variant="text" width="70%" />
            <app-skeleton variant="text" width="45%" />
          </div>
        </div>
        <app-skeleton variant="text" width="95%" />
        <app-skeleton variant="text" width="80%" />
        <div class="mt-auto flex items-end justify-between">
          <app-skeleton variant="text" width="6rem" />
          <app-skeleton variant="pill" width="3.5rem" />
        </div>
      </article>
    </ng-template>
  `,
})
export class MarketplaceSkeleton extends SkeletonHost {
  protected readonly featured = times(3);
  protected readonly chips = times(6);
  protected readonly cards = times(6);
}
