import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Installation, Listing } from '../models/marketplace.model';
import { installationPill } from '../models/marketplace-state';
import { ListingMark } from './listing-mark';
import { LocalizePipe } from './localize.pipe';
import { PriceSummary } from './price-summary';
import { ProviderLine } from './provider-line';
import { StatusPillView } from './status-pill';

/**
 * One listing in the grid. The whole card is a single link to its details — no nested
 * buttons — so it reads as one item to a screen reader and one tab stop to a keyboard.
 */
@Component({
  selector: 'app-listing-card',
  imports: [
    RouterLink,
    TranslatePipe,
    ListingMark,
    LocalizePipe,
    PriceSummary,
    ProviderLine,
    StatusPillView,
  ],
  host: { class: 'block h-full', role: 'listitem' },
  template: `
    <a
      class="group relative flex h-full flex-col gap-3 overflow-hidden rounded-2xl border-[1.468px] border-border-button bg-surface p-5 text-text no-underline shadow-[var(--shadow-app-card)] transition-[border-color,box-shadow] duration-150 hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      [class.min-h-[220px]]="featured()"
      [routerLink]="['/marketplace', listing().slug]"
      [attr.data-listing]="listing().slug"
    >
      <span
        class="absolute inset-y-0 start-0 w-1"
        [style.background]="listing().accent"
        aria-hidden="true"
      ></span>

      <div class="flex items-start gap-3">
        <app-listing-mark [listing]="listing()" [large]="featured()" />
        <div class="min-w-0 flex-1">
          <h3
            class="m-0 line-clamp-2 text-[15px] leading-[1.35] font-bold text-text group-hover:text-primary"
          >
            {{ listing().name | localize }}
          </h3>
          <app-provider-line class="mt-1" [listing]="listing()" />
        </div>
        @if (pill(); as status) {
          <app-status-pill [pill]="status" />
        }
      </div>

      <p class="m-0 line-clamp-2 text-[13px] leading-[1.5] text-text-muted">
        {{ listing().tagline | localize }}
      </p>

      <div class="mt-auto flex flex-wrap items-end justify-between gap-2 pt-1">
        <app-price-summary [listing]="listing()" />
        <span class="flex flex-wrap items-center gap-1" dir="ltr">
          <span class="visually-hidden">{{ 'marketplace.worksWith' | translate }}</span>
          @for (product of shownProducts(); track product) {
            <span
              class="rounded-md bg-surface-muted px-1.5 py-0.5 text-[10px] leading-[14px] font-bold text-text-muted"
            >
              RE {{ product.toUpperCase() }}
            </span>
          }
          @if (moreProducts() > 0) {
            <span class="text-[10px] font-bold text-text-muted">+{{ moreProducts() }}</span>
          }
        </span>
      </div>
    </a>
  `,
})
export class ListingCard {
  readonly listing = input.required<Listing>();
  readonly installation = input<Installation | null>(null);
  readonly featured = input(false);

  protected readonly pill = computed(() => {
    const installation = this.installation();
    return installation ? installationPill(installation) : null;
  });

  protected readonly shownProducts = computed(() => this.listing().worksWith.slice(0, 3));
  protected readonly moreProducts = computed(() =>
    Math.max(0, this.listing().worksWith.length - 3),
  );
}
