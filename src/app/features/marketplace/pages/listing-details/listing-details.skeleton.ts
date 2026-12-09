import { Component } from '@angular/core';
import { Skeleton, SkeletonHost, times } from '../../../../shared/ui/skeleton/skeleton';

/** Mirrors the details page: breadcrumb, banner hero with facts, content and the purchase card. */
@Component({
  selector: 'app-listing-details-skeleton',
  imports: [Skeleton],
  host: { class: 'ui-skeleton-stack' },
  template: `
    <span class="visually-hidden">{{ label() }}</span>

    <app-skeleton variant="text" width="14rem" />

    <div
      class="flex flex-col overflow-hidden rounded-[20px] border-[1.468px] border-border-button bg-surface"
    >
      <app-skeleton variant="block" width="100%" height="132px" />
      <div class="flex flex-col gap-3 px-6 pb-6">
        <app-skeleton variant="block" width="5.5rem" height="5.5rem" />
        <app-skeleton variant="title" width="40%" />
        <app-skeleton variant="text" width="25%" />
        <app-skeleton variant="text" width="60%" />
        <div class="mt-2 grid grid-cols-4 gap-3 max-w1024:grid-cols-2">
          @for (fact of facts; track fact) {
            <app-skeleton variant="block" width="100%" height="3.75rem" />
          }
        </div>
      </div>
    </div>

    <div class="grid grid-cols-[minmax(0,1fr)_340px] gap-6 max-w1024:grid-cols-1">
      <div class="flex flex-col gap-5">
        <app-skeleton variant="block" width="100%" height="3rem" />
        <div
          class="flex flex-col gap-2.5 rounded-[20px] border-[1.468px] border-border-button bg-surface p-6"
        >
          @for (line of lines; track line) {
            <app-skeleton variant="text" width="90%" />
          }
        </div>
      </div>
      <div
        class="flex flex-col gap-3 rounded-[20px] border-[1.468px] border-border-button bg-surface p-5 max-w1024:order-first"
      >
        <app-skeleton variant="title" width="50%" />
        <app-skeleton variant="text" width="40%" />
        <app-skeleton variant="button" width="100%" />
        <app-skeleton variant="block" width="100%" height="4rem" />
      </div>
    </div>
  `,
})
export class ListingDetailsSkeleton extends SkeletonHost {
  protected readonly facts = times(4);
  protected readonly lines = times(5);
}
