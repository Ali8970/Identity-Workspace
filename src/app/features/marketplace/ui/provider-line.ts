import { Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Listing } from '../models/marketplace.model';
import { LocalizePipe } from './localize.pipe';

/**
 * "By Brooch ✓" or "Partner name ✓", optionally followed by the category and a rating. Cards
 * leave the rating out: until reviews come from real installs it is noise on a grid.
 */
@Component({
  selector: 'app-provider-line',
  imports: [TranslatePipe, LocalizePipe],
  host: {
    class: 'flex min-w-0 items-center gap-x-1.5 gap-y-0.5 text-[12px] text-text-muted',
    // A card keeps provider · category on one line (each truncates); the details page wraps.
    '[class.flex-wrap]': '!showCategory()',
    '[class.whitespace-nowrap]': 'showCategory()',
  },
  template: `
    <span class="inline-flex min-w-0 shrink items-center gap-1">
      @if (listing().provider.isBrooch) {
        <span class="truncate">{{ 'marketplace.byBrooch' | translate }}</span>
      } @else {
        <span class="truncate">{{ listing().provider.name | localize }}</span>
      }
      @if (listing().provider.verified) {
        <svg class="size-3.5 shrink-0 text-info" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M8 1.5 9.6 3l2.2-.2.6 2.1 1.9 1.1-.8 2 .8 2-1.9 1.1-.6 2.1-2.2-.2L8 14.5 6.4 13l-2.2.2-.6-2.1-1.9-1.1.8-2-.8-2 1.9-1.1.6-2.1 2.2.2L8 1.5Z"
            fill="currentColor"
          />
          <path
            d="m5.5 8 1.7 1.7L10.6 6.3"
            stroke="#fff"
            stroke-width="1.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <span class="visually-hidden">
          {{
            (listing().provider.isBrooch
              ? 'marketplace.badge.brooch'
              : 'marketplace.badge.verified'
            ) | translate
          }}
        </span>
      }
    </span>
    @if (showCategory()) {
      <span class="inline-flex min-w-0 shrink-[2] items-center gap-1.5">
        <span aria-hidden="true">·</span>
        <span class="truncate">{{ 'marketplace.category.' + listing().category | translate }}</span>
      </span>
    }
    @if (showRating() && listing().rating !== null) {
      <span class="inline-flex items-center gap-1">
        <span class="text-warning" aria-hidden="true">★</span>
        <span>
          {{
            'marketplace.rating'
              | translate: { rating: listing().rating, count: listing().ratingCount }
          }}
        </span>
        @if (listing().isDemo) {
          <span class="rounded bg-surface-muted px-1 text-[10px] font-bold">
            {{ 'marketplace.demo.tag' | translate }}
          </span>
        }
      </span>
    }
  `,
})
export class ProviderLine {
  readonly listing = input.required<Listing>();
  readonly showCategory = input(false);
  readonly showRating = input(true);
}
