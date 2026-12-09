import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Installation, Listing } from '../models/marketplace.model';
import { installationPill } from '../models/marketplace-state';
import { ListingMark } from './listing-mark';
import { ListingTypeIcon } from './listing-type-icon';
import { LocalizePipe } from './localize.pipe';
import { PriceSummary } from './price-summary';
import { ProviderLine } from './provider-line';
import { StatusPillView } from './status-pill';

/**
 * One listing: its colour as a banner, its mark lifted over the edge, then name, provider,
 * value line, price and a "View details" cue. Used for every grid (featured, all, related);
 * `featured` only adds the "Featured" badge.
 *
 * The whole card is a single link — no nested buttons — so it reads as one item to a screen
 * reader and one tab stop to a keyboard. The status ("Trial until 14 December 2026") sits on
 * the white row beside the mark — on the banner it wrapped under the lifted mark and was
 * hidden — and the name has a full-width row of its own, so neither squeezes the other.
 */
@Component({
  selector: 'app-listing-card',
  imports: [
    RouterLink,
    TranslatePipe,
    ListingMark,
    ListingTypeIcon,
    LocalizePipe,
    PriceSummary,
    ProviderLine,
    StatusPillView,
  ],
  host: { class: 'block h-full', role: 'listitem' },
  template: `
    <a
      class="group flex h-full flex-col overflow-hidden rounded-2xl border-[1.468px] border-border-button bg-surface text-text no-underline shadow-[var(--shadow-app-card)] transition-[border-color,box-shadow,translate] duration-200 hover:-translate-y-1 hover:border-primary/50 hover:shadow-[0_16px_34px_-16px_rgba(15,39,53,0.38)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      [routerLink]="['/marketplace', listing().slug]"
      [attr.data-listing]="listing().slug"
    >
      <div class="relative h-[92px] shrink-0 overflow-hidden" [style.background]="banner()">
        <span
          class="absolute -end-8 -top-10 size-36 rounded-full bg-white/10 transition-transform duration-500 group-hover:scale-110 motion-reduce:transition-none"
          aria-hidden="true"
        ></span>
        <span
          class="absolute end-24 -bottom-14 size-28 rounded-full bg-white/10 transition-transform duration-500 group-hover:-translate-x-2 motion-reduce:transition-none"
          aria-hidden="true"
        ></span>
        <div class="relative flex flex-wrap items-start justify-between gap-2 p-4">
          <span class="flex flex-wrap items-center gap-1.5">
            @if (featured()) {
              <span [class]="glassBadge">
                <svg class="size-3" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <path
                    d="m8 1.5 1.9 4.1 4.6.5-3.4 3.1 1 4.4L8 11.4l-4.1 2.2 1-4.4L1.5 6.1l4.6-.5L8 1.5Z"
                  />
                </svg>
                {{ 'marketplace.featuredBadge' | translate }}
              </span>
            }
            <span [class]="glassBadge">
              <app-listing-type-icon class="[&_svg]:size-3" [type]="listing().type" />
              {{ 'marketplace.typeBadge.' + listing().type | translate }}
            </span>
          </span>
        </div>
      </div>

      <div class="flex flex-1 flex-col px-5 pb-5">
        <div class="relative z-10 -mt-8 flex flex-wrap items-end justify-between gap-2">
          <span
            class="w-fit rounded-[14px] bg-surface p-1 shadow-[var(--shadow-app-card)] transition-transform duration-300 group-hover:-translate-y-0.5 motion-reduce:transition-none"
          >
            <app-listing-mark [listing]="listing()" [large]="true" />
          </span>
          @if (pill(); as status) {
            <app-status-pill class="mb-1" [pill]="status" />
          }
        </div>

        <h3
          class="mt-3 mb-0 line-clamp-2 text-[17px] leading-[1.4] font-bold text-text transition-colors group-hover:text-primary"
        >
          {{ listing().name | localize }}
        </h3>
        <app-provider-line
          class="mt-1"
          [listing]="listing()"
          [showCategory]="true"
          [showRating]="false"
        />
        <p class="mt-3 mb-4 line-clamp-2 text-[13px] leading-[1.55] text-text-muted">
          {{ listing().tagline | localize }}
        </p>

        <span class="mb-4 flex flex-wrap items-center gap-1" dir="ltr">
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

        <div
          class="mt-auto flex flex-wrap items-end justify-between gap-x-3 gap-y-2 border-t border-border-subtle pt-4"
        >
          <app-price-summary [listing]="listing()" />
          <span
            class="inline-flex items-center gap-1 text-[13px] font-semibold text-primary"
            aria-hidden="true"
          >
            {{ 'marketplace.viewDetails' | translate }}
            <svg
              class="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
              viewBox="0 0 16 16"
              fill="none"
            >
              <path
                d="M3.5 8h9M9 4.5 12.5 8 9 11.5"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </span>
        </div>
      </div>
    </a>
  `,
})
export class ListingCard {
  readonly listing = input.required<Listing>();
  readonly installation = input<Installation | null>(null);
  readonly featured = input(false);

  protected readonly glassBadge =
    'inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] leading-4 font-bold whitespace-nowrap text-white backdrop-blur-sm';

  protected readonly pill = computed(() => {
    const installation = this.installation();
    return installation ? installationPill(installation) : null;
  });

  protected readonly banner = computed(
    () => `linear-gradient(135deg, ${this.listing().accent} 0%, #14325c 135%)`,
  );

  protected readonly shownProducts = computed(() => this.listing().worksWith.slice(0, 3));
  protected readonly moreProducts = computed(() =>
    Math.max(0, this.listing().worksWith.length - 3),
  );
}
