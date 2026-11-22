import { Component, computed, inject, input } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/i18n/language.service';
import { SubscriptionRenewalPreviewView } from '../../../../models/subscription.model';
import { formatMoney } from '../../../../shared/utils/format-money';
import { formatMonths } from '../../../../shared/utils/format-months';
import { formatCount, formatPercent } from '../../../../shared/utils/format-number';

/**
 * What renewing on today's package terms changes, and how the server priced the renewal.
 * Every difference here is one the preview reports; nothing is compared on this side.
 */
@Component({
  selector: 'app-renewal-changes',
  imports: [TranslatePipe],
  template: `
    <h4 class="m-0 mt-4 text-[13px] font-bold text-text">{{ 'subscription.whatChanges' | translate }}</h4>
    @if (changes().length > 0) {
      <ul class="m-0 mt-2 flex list-none flex-col gap-1.5 p-0">
        @for (change of changes(); track change.label) {
          <li class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-lg border-[1.468px] border-border-subtle px-3 py-2 text-[13px]">
            <span class="font-semibold text-text">{{ change.label }}</span>
            <span class="text-text-muted">{{ change.detail }}</span>
          </li>
        }
      </ul>
    } @else {
      <p class="m-0 mt-2 text-[13px] text-text-muted">{{ 'subscription.noChanges' | translate }}</p>
    }

    @if (breakdown(); as rows) {
      <details class="mt-4 rounded-lg border-[1.468px] border-border-subtle px-3 py-2">
        <summary class="cursor-pointer text-[13px] font-semibold text-info-text">
          {{ 'subscription.breakdown' | translate }}
        </summary>
        <dl class="m-0 mt-2 flex flex-col gap-1.5 text-[13px]">
          @for (row of rows; track row.label) {
            <div class="flex justify-between gap-3" [class.font-bold]="row.strong" [class.text-text-muted]="row.muted">
              <dt>{{ row.label }}</dt>
              <dd class="m-0 tabular-nums">{{ row.value }}</dd>
            </div>
          }
        </dl>
      </details>
    }
  `,
})
export class RenewalChanges {
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);

  readonly preview = input.required<SubscriptionRenewalPreviewView>();

  /** One line per difference: price, term, applications, limits and features left out. */
  protected readonly changes = computed(() => {
    const preview = this.preview();
    const language = this.language.current();
    const t = (key: string, params?: Record<string, unknown>) =>
      this.translate.instant(key, params) as string;
    const renewal = preview.renewal;
    if (renewal === null) {
      return [];
    }
    const lines: { label: string; detail: string }[] = [];
    if (preview.priceChanged) {
      lines.push({
        label: t('subscription.change.price'),
        detail: t('subscription.change.fromTo', {
          from: formatMoney(preview.current.price, preview.current.currency, language),
          to: formatMoney(renewal.price, renewal.currency, language),
        }),
      });
    }
    if (preview.durationChanged) {
      lines.push({
        label: t('subscription.change.term'),
        detail: t('subscription.change.fromTo', {
          from: this.months(preview.current.durationMonths),
          to: this.months(renewal.durationMonths),
        }),
      });
    }
    for (const key of preview.addedApplications) {
      lines.push({ label: this.application(key), detail: t('subscription.change.added') });
    }
    for (const key of preview.removedApplications) {
      lines.push({ label: this.application(key), detail: t('subscription.change.removed') });
    }
    for (const change of preview.limitChanges) {
      const label = this.language.pick(change.nameAr, change.nameEn) || change.featureCode;
      const detail = change.isAdded
        ? t('subscription.change.added')
        : change.isRemoved
          ? t('subscription.change.removed')
          : t('subscription.change.fromTo', {
              from: this.limit(change.currentLimit),
              to: this.limit(change.renewalLimit),
            });
      lines.push({ label, detail });
    }
    for (const feature of preview.excludedFeatures) {
      lines.push({
        label: this.language.pick(feature.nameAr, feature.nameEn) || feature.code,
        detail: t('subscription.change.notIncluded'),
      });
    }
    return lines;
  });

  /** The server's own figures for the renewal: monthly × term, the discount, then the VAT inside. */
  protected readonly breakdown = computed(() => {
    const terms = this.preview().renewalCommercialTerms;
    const language = this.language.current();
    if (terms === null || terms.finalPrice <= 0) {
      return null;
    }
    const money = (amount: number) => formatMoney(amount, terms.currency, language);
    const t = (key: string, params?: Record<string, unknown>) =>
      this.translate.instant(key, params) as string;
    const rows: { label: string; value: string; strong?: boolean; muted?: boolean }[] = [];
    if (terms.monthlySubtotal !== null) {
      rows.push({ label: t('subscription.monthlyFeatures'), value: money(terms.monthlySubtotal) });
      rows.push({
        label: t('subscription.timesTerm', { term: this.months(terms.durationMonths) }),
        value: money(terms.basePrice),
      });
    }
    if (terms.discountAmount > 0) {
      rows.push({
        label: t('subscription.discount', { rate: formatPercent(terms.discountPercent, language) }),
        value: `− ${money(terms.discountAmount)}`,
      });
    }
    if (terms.finalPriceOverride !== null) {
      rows.push({ label: t('subscription.packagePrice'), value: money(terms.finalPriceOverride) });
    }
    rows.push({ label: t('subscription.total'), value: money(terms.finalPrice), strong: true });
    rows.push({ label: t('subscription.excludingVat'), value: money(terms.priceExcludingVat), muted: true });
    rows.push({
      label: t('subscription.vat', { rate: formatPercent(terms.vatRatePercent, language) }),
      value: money(terms.vatAmount),
      muted: true,
    });
    return rows;
  });

  private months(count: number | null): string {
    return count === null
      ? (this.translate.instant('subscription.noEnd') as string)
      : formatMonths(this.translate, count, this.language.current());
  }

  private limit(value: number | null): string {
    return value === null
      ? (this.translate.instant('subscription.notSet') as string)
      : formatCount(value, this.language.current());
  }

  private application(key: string): string {
    return this.language.labelOr(`permissions.apps.${key}`, key);
  }
}
