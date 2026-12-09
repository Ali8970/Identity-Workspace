import { Component } from '@angular/core';
import { Skeleton, SkeletonHost, times } from '../../../../shared/ui/skeleton/skeleton';

/** Mirrors the details page: header card, then content and the pricing aside. */
@Component({
  selector: 'app-listing-details-skeleton',
  imports: [Skeleton],
  host: { class: 'ui-skeleton-stack' },
  template: `
    <span class="visually-hidden">{{ label() }}</span>

    <div
      class="flex items-start gap-4 rounded-2xl border-[1.468px] border-border-button bg-surface p-5"
    >
      <app-skeleton variant="block" width="4rem" height="4rem" />
      <div class="flex flex-1 flex-col gap-2.5">
        <app-skeleton variant="title" width="40%" />
        <app-skeleton variant="text" width="25%" />
        <app-skeleton variant="text" width="60%" />
      </div>
      <app-skeleton variant="button" width="8rem" />
    </div>

    <div class="grid grid-cols-[minmax(0,1fr)_320px] gap-5 max-w1024:grid-cols-1">
      <div class="flex flex-col gap-5">
        <app-skeleton variant="block" width="100%" height="10rem" />
        <div
          class="flex flex-col gap-2.5 rounded-2xl border-[1.468px] border-border-button bg-surface p-5"
        >
          @for (line of lines; track line) {
            <app-skeleton variant="text" width="90%" />
          }
        </div>
      </div>
      <div
        class="flex flex-col gap-3 rounded-2xl border-[1.468px] border-border-button bg-surface p-5"
      >
        <app-skeleton variant="title" width="50%" />
        <app-skeleton variant="block" width="100%" height="4.5rem" />
        <app-skeleton variant="block" width="100%" height="4.5rem" />
      </div>
    </div>
  `,
})
export class ListingDetailsSkeleton extends SkeletonHost {
  protected readonly lines = times(5);
}
