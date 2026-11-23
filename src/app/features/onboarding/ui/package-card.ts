import { Component, computed, inject, input, output } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../core/i18n/language.service';
import { AvailablePackageView } from '../../../models/subscription.model';
import { formatMoney } from '../../../shared/utils/format-money';
import { formatMonths } from '../../../shared/utils/format-months';
import { formatPercent } from '../../../shared/utils/format-number';

/**
 * One row of the priced catalogue.
 *
 * Everything shown is rendered as the server gave it. A package is free because `isFree` says
 * so — never because its price happens to be zero — and it is selectable because `isAvailable`
 * says so, never because this component worked out that it should be.
 */
@Component({
  selector: 'app-package-card',
  imports: [TranslatePipe],
  // An embedded card sits inside a frame that draws its border (the recommended package), so it
  // drops its own border, icon and selection ring. Here rather than in the global auth styles so
  // it loads with the pages that list packages.
  styles: `
    .auth-package-card--embedded,
    .auth-package-card--embedded.auth-package-card--selected,
    .auth-package-card--embedded:hover:not(:disabled) {
      padding: 0;
      border: 0;
      background: transparent;
      box-shadow: none;
    }
    .auth-package-card--embedded .auth-package-card__icon {
      display: none;
    }
  `,
  template: `
    <button
      type="button"
      class="auth-package-card"
      role="radio"
      [attr.aria-checked]="selected()"
      [class.auth-package-card--selected]="selected()"
      [class.auth-package-card--embedded]="embedded()"
      [disabled]="busy() || !package().isAvailable"
      (click)="chosen.emit(package())"
    >
      <span class="auth-package-card__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      </span>

      <span class="auth-package-card__body">
        <span class="auth-package-card__name">{{ name() }}</span>
        <span class="auth-package-card__price">{{ price() }}</span>
        <span class="auth-package-card__desc">{{ terms() }}</span>
        @if (vatLine(); as line) {
          <span class="auth-package-card__desc">{{ line }}</span>
        }

        @if (description()) {
          <span class="auth-package-card__desc">{{ description() }}</span>
        }

        @if (includedApplications().length > 0) {
          <span class="auth-package-card__apps">
            @for (app of includedApplications(); track app) {
              <span class="auth-package-card__app">{{ app }}</span>
            }
          </span>
        }

        @if (package().isFreeTrial) {
          <span class="auth-package-card__badge">
            {{ 'onboarding.package.freeTrialBadge' | translate }}
          </span>
        } @else if (saving(); as amount) {
          <span class="auth-package-card__badge">
            {{ 'onboarding.package.saveBadge' | translate: { amount } }}
          </span>
        }

        @if (!package().isAvailable) {
          <span class="auth-package-card__note">{{ disabledReason() }}</span>
        }
      </span>

      <span class="auth-package-card__check" aria-hidden="true">
        @if (selected()) {
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="m5 12 5 5L19 7" />
          </svg>
        }
      </span>
    </button>
  `,
})
export class PackageCard {
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);

  readonly package = input.required<AvailablePackageView>();
  readonly selected = input(false);
  readonly busy = input(false);
  /** Inside another frame (the recommended package): no border, icon or ring of its own. */
  readonly embedded = input(false);

  readonly chosen = output<AvailablePackageView>();

  protected readonly name = computed(() =>
    this.language.pick(this.package().nameAr, this.package().nameEn),
  );

  protected readonly description = computed(() =>
    this.language.pick(this.package().descriptionAr, this.package().descriptionEn),
  );

  /**
   * The whole-term price, VAT included. Free is a server fact (`isFree`), not an observation
   * about the price.
   *
   * `TranslateService.instant` is not reactive, so the current language is read from the
   * signal here — that is what re-runs this on a language switch.
   */
  protected readonly price = computed(() => {
    const pkg = this.package();
    const language = this.language.current();
    return pkg.isFree
      ? (this.translate.instant('onboarding.package.free') as string)
      : formatMoney(pkg.price, pkg.currency, language);
  });

  /** What the price covers: the term, and whether a card is needed. */
  protected readonly terms = computed(() => {
    const pkg = this.package();
    const term = formatMonths(this.translate, pkg.durationMonths, this.language.current());
    const key = pkg.isFreeTrial
      ? 'onboarding.package.trialTerms'
      : pkg.isFree
        ? 'onboarding.package.freeTerms'
        : 'onboarding.package.paidTerms';
    return this.translate.instant(key, { term }) as string;
  });

  /** The VAT inside the price and what the features are worth a month, as the server priced them. */
  protected readonly vatLine = computed(() => {
    const pkg = this.package();
    const language = this.language.current();
    if (pkg.isFree || pkg.vatAmount === null || pkg.vatRatePercent === null) {
      return null;
    }
    const vat = formatMoney(pkg.vatAmount, pkg.currency, language);
    const rate = formatPercent(pkg.vatRatePercent, language);
    return pkg.monthlySubtotal
      ? (this.translate.instant('onboarding.package.vatAndMonthly', {
          vat,
          rate,
          monthly: formatMoney(pkg.monthlySubtotal, pkg.currency, language),
        }) as string)
      : (this.translate.instant('onboarding.package.vatIncluded', { vat, rate }) as string);
  });

  /** The package discount, when the server applied one. */
  protected readonly saving = computed(() => {
    const pkg = this.package();
    return !pkg.isFree && pkg.discountAmount
      ? formatMoney(pkg.discountAmount, pkg.currency, this.language.current())
      : null;
  });

  protected readonly includedApplications = computed(() =>
    this.package().includedApplications.map((key) =>
      this.language.labelOr(`permissions.apps.${key}`, key),
    ),
  );

  /**
   * Why the server disabled this package. Known reasons get real copy; an unrecognised one
   * falls back to a neutral line rather than echoing a server string into the UI.
   */
  protected readonly disabledReason = computed(() => {
    const reason = this.package().disabledReason;
    const fallback = this.translate.instant('onboarding.package.disabled.default') as string;
    return reason
      ? this.language.labelOr(`onboarding.package.disabled.${reason}`, fallback)
      : fallback;
  });
}
