import { Component, computed, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../../core/i18n/language.service';
import { formatMoney } from '../../../shared/utils/format-money';
import { Listing } from '../models/marketplace.model';

/**
 * "From 149 SAR / month", "Free", "Quote on request", plus the trial length. Display only:
 * prices are the catalogue's, never worked out here.
 */
@Component({
  selector: 'app-price-summary',
  imports: [TranslatePipe],
  host: { class: 'flex min-w-0 flex-col' },
  template: `
    @switch (listing().priceModel) {
      @case ('free') {
        <span class="text-[13px] font-bold text-text">{{
          'marketplace.price.free' | translate
        }}</span>
      }
      @case ('quote') {
        <span class="text-[13px] font-bold text-text">{{
          'marketplace.price.quote' | translate
        }}</span>
      }
      @default {
        <span class="text-[13px] font-bold text-text">
          {{ 'marketplace.price.from' | translate: { price: fromPrice() } }}
        </span>
      }
    }
    @if (trialDays()) {
      <span class="text-[11px] font-semibold text-info">
        {{ 'marketplace.price.trial' | translate: { days: trialDays() } }}
      </span>
    }
  `,
})
export class PriceSummary {
  private readonly language = inject(LanguageService);

  readonly listing = input.required<Listing>();

  protected readonly fromPrice = computed(() => {
    const listing = this.listing();
    return listing.fromMonthlyPrice === null
      ? ''
      : formatMoney(listing.fromMonthlyPrice, listing.currency, this.language.current());
  });

  protected readonly trialDays = computed(() =>
    Math.max(0, ...this.listing().plans.map((plan) => plan.trialDays ?? 0)),
  );
}
