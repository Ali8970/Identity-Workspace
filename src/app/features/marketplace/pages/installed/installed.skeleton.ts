import { Component } from '@angular/core';
import { Skeleton, SkeletonHost, times } from '../../../../shared/ui/skeleton/skeleton';

/** Mirrors the Installed list: tabs, then rows. */
@Component({
  selector: 'app-installed-skeleton',
  imports: [Skeleton],
  host: { class: 'ui-skeleton-stack' },
  template: `
    <span class="visually-hidden">{{ label() }}</span>
    <div class="flex gap-2">
      @for (tab of tabs; track tab) {
        <app-skeleton variant="pill" width="7rem" height="2rem" />
      }
    </div>
    <div class="rounded-2xl border-[1.468px] border-border-button bg-surface">
      @for (row of rows; track row) {
        <div
          class="flex items-center gap-3 border-b border-border-subtle px-5 py-4 last:border-b-0"
        >
          <app-skeleton variant="block" width="3rem" height="3rem" />
          <div class="flex flex-1 flex-col gap-2">
            <app-skeleton variant="text" width="35%" />
            <app-skeleton variant="text" width="20%" />
          </div>
          <app-skeleton variant="button" width="6rem" />
        </div>
      }
    </div>
  `,
})
export class InstalledSkeleton extends SkeletonHost {
  protected readonly tabs = times(3);
  protected readonly rows = times(3);
}
