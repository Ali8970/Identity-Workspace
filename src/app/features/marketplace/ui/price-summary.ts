import { Component, computed, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { AppLanguage, LanguageService } from '../../../core/i18n/language.service';
import { formatMoney } from '../../../shared/utils/format-money';
import { Listing } from '../models/marketplace.model';

/** A whole price reads cleaner without `.00`; anything with halalas keeps them. */
export function compactMoney(amount: number, currency: string, language: AppLanguage): string {
  if (!Number.isInteger(amount)) {
    return formatMoney(amount, currency, language);
  }
  try {
    return new Intl.NumberFormat(language === 'ar' ? 'ar-SA' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return formatMoney(amount, currency, language);
  }
}

/**
 * The card's price block: "From · 149 SAR / month", "Free" or "Quote on request", with the
 * trial length under it. Display only: prices are the catalogue's, never worked out here.
 */
@Component({
  selector: 'app-price-summary',
  imports: [TranslatePipe],
  host: { class: 'flex min-w-0 flex-col gap-0.5' },
  template: `
    @switch (listing().priceModel) {
      @case ('free') {
        <span class="text-[15px] leading-[22px] font-bold text-success-text">
          {{ 'marketplace.price.free' | translate }}
        </span>
      }
      @case ('quote') {
        <span class="text-[14px] leading-[22px] font-bold text-text">
          {{ 'marketplace.price.quote' | translate }}
        </span>
      }
      @default {
        <span class="text-[11px] leading-[14px] text-text-muted">
          {{ 'marketplace.price.fromShort' | translate }}
        </span>
        <span class="flex flex-wrap items-baseline gap-x-1">
          <bdi class="text-[16px] leading-[22px] font-bold whitespace-nowrap text-text">
            {{ fromPrice() }}
          </bdi>
          <span class="text-[12px] text-text-muted">
            {{ 'marketplace.price.perMonth' | translate }}
          </span>
        </span>
      }
    }
    @if (trialDays()) {
      <span class="text-[11px] leading-[16px] font-semibold text-info">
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
      : compactMoney(listing.fromMonthlyPrice, listing.currency, this.language.current());
  });

  protected readonly trialDays = computed(() =>
    Math.max(0, ...this.listing().plans.map((plan) => plan.trialDays ?? 0)),
  );
}
