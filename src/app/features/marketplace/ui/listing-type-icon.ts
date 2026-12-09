import { Component, input } from '@angular/core';
import { ListingType } from '../models/marketplace.model';

/** One glyph per listing type (`null` = all), so the tabs and card badges read at a glance. */
@Component({
  selector: 'app-listing-type-icon',
  host: { class: 'inline-flex shrink-0', 'aria-hidden': 'true' },
  template: `
    <svg class="size-4" viewBox="0 0 16 16" fill="none">
      @switch (type()) {
        @case ('brooch') {
          <path
            d="M8 1.75 9.4 6.6l4.85 1.4L9.4 9.4 8 14.25 6.6 9.4 1.75 8 6.6 6.6 8 1.75Z"
            stroke="currentColor"
            stroke-width="1.4"
            stroke-linejoin="round"
          />
        }
        @case ('integration') {
          <path
            d="M6 2.5v3M10 2.5v3M4.5 5.5h7v2.25a3.5 3.5 0 0 1-7 0V5.5ZM8 11.25v2.25"
            stroke="currentColor"
            stroke-width="1.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        }
        @case ('service') {
          <path
            d="M2.25 5.75h11.5v7.5H2.25zM5.75 5.75v-1.5a1 1 0 0 1 1-1h2.5a1 1 0 0 1 1 1v1.5M2.25 9h11.5"
            stroke="currentColor"
            stroke-width="1.4"
            stroke-linejoin="round"
          />
        }
        @default {
          <path
            d="M2.5 2.5h4.25v4.25H2.5zM9.25 2.5h4.25v4.25H9.25zM2.5 9.25h4.25v4.25H2.5zM9.25 9.25h4.25v4.25H9.25z"
            stroke="currentColor"
            stroke-width="1.4"
            stroke-linejoin="round"
          />
        }
      }
    </svg>
  `,
})
export class ListingTypeIcon {
  readonly type = input<ListingType | null>(null);
}
