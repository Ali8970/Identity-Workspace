import { Component, computed, input } from '@angular/core';
import { Listing } from '../models/marketplace.model';

/** The listing's mark: its monogram on its accent colour. The demo uses no real logos. */
@Component({
  selector: 'app-listing-mark',
  host: { class: 'inline-flex shrink-0', 'aria-hidden': 'true' },
  template: `
    <span [class]="markClass()" [style.background]="listing().accent" dir="ltr">
      {{ listing().monogram }}
    </span>
  `,
})
export class ListingMark {
  readonly listing = input.required<Pick<Listing, 'monogram' | 'accent'>>();
  readonly large = input(false);

  protected readonly markClass = computed(
    () =>
      `grid place-items-center rounded-xl font-extrabold tracking-tight text-white ${
        this.large() ? 'size-16 text-[18px]' : 'size-12 text-[14px]'
      }`,
  );
}
