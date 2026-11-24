import { Component, computed, inject, input, output } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/i18n/language.service';
import { AvailablePackageView } from '../../../../models/subscription.model';
import { formatMoney } from '../../../../shared/utils/format-money';
import { formatMonths } from '../../../../shared/utils/format-months';
import { formatCount, formatPercent } from '../../../../shared/utils/format-number';

/** How the card is framed. Selection wins, so a suggested plan still reads as the choice. */
type PackageFrame = 'plain' | 'recommended' | 'exclusive' | 'current' | 'selected';

/**
 * One package in the workspace catalogue, as a comparison card.
 *
 * Free, payable, suggested and selectable all come from the server's fields. The card never
 * decides them from the price.
 */
@Component({
  selector: 'app-subscription-package-plan',
  imports: [TranslatePipe],
  host: { class: 'block h-full' },
  template: `
    <button
      type="button"
      class="group/plan relative flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-[10px] border-[1.468px] border-solid border-border-button bg-surface p-0 text-start font-sans text-text shadow-shell-card outline-none transition-[border-color,outline-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-info enabled:hover:border-info data-[frame=recommended]:border-info data-[frame=exclusive]:border-warning data-[frame=current]:border-success data-[frame=selected]:border-info data-[frame=selected]:outline-2 data-[frame=selected]:outline-offset-2 data-[frame=selected]:outline-info disabled:cursor-not-allowed"
      role="radio"
      [attr.data-package-id]="package().packageId"
      [attr.data-frame]="frame()"
      [attr.aria-checked]="selected()"
      [attr.aria-posinset]="position()"
      [attr.aria-setsize]="setSize()"
      [attr.tabindex]="tabIndex()"
      [disabled]="busy() || !package().isAvailable"
      (click)="chosen.emit(package())"
    >
      <span
        class="h-1 w-full bg-border-strong group-data-[frame=recommended]/plan:bg-info group-data-[frame=exclusive]/plan:bg-warning group-data-[frame=current]/plan:bg-success group-data-[frame=selected]/plan:bg-info"
        aria-hidden="true"
      ></span>

      <span class="flex flex-1 flex-col gap-4 p-4">
        <span class="flex items-start justify-between gap-3">
          <span class="flex min-h-6 flex-wrap items-center gap-1.5">
            @if (package().isPrivate) {
              <span [class]="warningBadge">
                {{ 'onboarding.package.recommended.exclusiveLabel' | translate }}
              </span>
            } @else if (package().isRecommended) {
              <span [class]="infoBadge">
                {{ 'onboarding.package.recommended.label' | translate }}
              </span>
            }
            @if (package().isFreeTrial) {
              <span [class]="successBadge">
                {{ 'onboarding.package.freeTrialBadge' | translate }}
              </span>
            }
            @if (package().disabledReason === 'alreadyCurrent') {
              <span [class]="successBadge">
                {{ 'subscription.packages.currentBadge' | translate }}
              </span>
            }
            @if (saving(); as amount) {
              <span [class]="successBadge">
                {{ 'onboarding.package.saveBadge' | translate: { amount } }}
              </span>
            }
          </span>
          @if (package().isAvailable) {
            <span
              class="grid size-5 shrink-0 place-items-center rounded-full border-[1.468px] border-solid border-border-button bg-surface text-on-primary group-data-[frame=selected]/plan:border-info group-data-[frame=selected]/plan:bg-info"
              aria-hidden="true"
            >
              @if (selected()) {
                <svg
                  class="size-3"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="3"
                >
                  <path d="m5 12 5 5L20 7" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              }
            </span>
          }
        </span>

        <span class="block min-h-11 text-[17px] leading-tight font-bold text-text">{{
          name()
        }}</span>

        <span>
          <span
            class="block text-[1.75rem] leading-none font-extrabold tracking-tight text-text tabular-nums"
            [class.text-success]="package().isFree"
          >
            {{ price() }}
          </span>
          <span class="mt-1.5 block text-[12px] leading-5 text-text-muted">{{ terms() }}</span>
          @if (vatLine(); as line) {
            <span class="mt-0.5 block text-[12px] leading-5 text-text-muted">{{ line }}</span>
          }
        </span>

        @if (description()) {
          <span class="block text-[13px] leading-snug text-text-muted">{{ description() }}</span>
        }

        @if (applications().length > 0) {
          <span>
            <span class="mb-1.5 block text-[11px] font-semibold text-text-muted">
              {{ 'subscription.packages.applications' | translate }}
            </span>
            <ul class="m-0 flex list-none flex-wrap gap-1.5 p-0">
              @for (app of applications(); track app.key) {
                <li
                  class="rounded-md bg-primary-light px-2 py-0.5 text-[11px] font-semibold text-info-text"
                >
                  {{ app.label }}
                </li>
              }
            </ul>
          </span>
        }

        @if (features().length > 0) {
          <span class="border-t border-solid border-border-button pt-3">
            <span class="mb-2 block text-[11px] font-semibold text-text-muted">
              {{ 'subscription.packages.included' | translate }}
            </span>
            <ul class="m-0 flex list-none flex-col gap-1.5 p-0">
              @for (feature of features(); track feature.code) {
                <li class="flex items-baseline justify-between gap-3 text-[13px] leading-5">
                  <span class="flex min-w-0 items-start gap-2">
                    <svg
                      class="mt-0.5 size-3.5 shrink-0 text-success"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.4"
                      aria-hidden="true"
                    >
                      <path d="m5 12 5 5L20 7" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                    <span class="text-text">{{ feature.name }}</span>
                  </span>
                  @if (feature.limit) {
                    <span class="shrink-0 font-semibold text-text tabular-nums">{{
                      feature.limit
                    }}</span>
                  }
                </li>
              }
            </ul>
          </span>
        }

        <span class="mt-auto flex flex-col gap-3">
          @if (!package().isAvailable) {
            <span [class]="noteClass()">{{ disabledReason() }}</span>
          } @else {
            <span
              class="text-[13px] font-semibold text-text-muted group-data-[frame=selected]/plan:text-info-text"
            >
              {{ actionLabel() | translate }}
            </span>
          }
        </span>
      </span>
    </button>
  `,
})
export class SubscriptionPackagePlan {
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);

  readonly package = input.required<AvailablePackageView>();
  readonly selected = input(false);
  readonly busy = input(false);
  /** Roving tabindex: 0 on the active package, -1 on the rest. */
  readonly tabIndex = input(0);
  readonly position = input(1);
  readonly setSize = input(1);

  readonly chosen = output<AvailablePackageView>();

  protected readonly infoBadge =
    'inline-flex items-center rounded-full bg-info-bg px-2 py-0.5 text-[11px] font-semibold leading-4 text-info-text';
  protected readonly successBadge =
    'inline-flex items-center rounded-full bg-success-bg px-2 py-0.5 text-[11px] font-semibold leading-4 text-success-text';
  protected readonly warningBadge =
    'inline-flex items-center rounded-full bg-warning-bg px-2 py-0.5 text-[11px] font-semibold leading-4 text-warning-text';

  protected readonly frame = computed((): PackageFrame => {
    if (this.selected()) {
      return 'selected';
    }
    if (this.package().disabledReason === 'alreadyCurrent') {
      return 'current';
    }
    if (this.package().isPrivate) {
      return 'exclusive';
    }
    if (this.package().isRecommended) {
      return 'recommended';
    }
    return 'plain';
  });

  protected readonly name = computed(() =>
    this.language.pick(this.package().nameAr, this.package().nameEn),
  );

  protected readonly description = computed(() =>
    this.language.pick(this.package().descriptionAr, this.package().descriptionEn),
  );

  /** The whole-term price. Free is `isFree`, never a zero price. */
  protected readonly price = computed(() => {
    const pkg = this.package();
    const language = this.language.current();
    return pkg.isFree
      ? (this.translate.instant('onboarding.package.free') as string)
      : formatMoney(pkg.price, pkg.currency, language);
  });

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

  /** The VAT inside the price. The figure above is what is paid, so this stays a single line. */
  protected readonly vatLine = computed(() => {
    const pkg = this.package();
    const language = this.language.current();
    if (pkg.isFree || pkg.vatAmount === null || pkg.vatRatePercent === null) {
      return null;
    }
    return this.translate.instant('onboarding.package.vatIncluded', {
      vat: formatMoney(pkg.vatAmount, pkg.currency, language),
      rate: formatPercent(pkg.vatRatePercent, language),
    }) as string;
  });

  protected readonly noteClass = computed(() =>
    this.package().disabledReason === 'alreadyCurrent'
      ? 'rounded-lg bg-success-bg px-2.5 py-2 text-[12px] leading-5 text-success-text'
      : 'rounded-lg bg-warning-bg px-2.5 py-2 text-[12px] leading-5 text-warning-text',
  );

  protected readonly saving = computed(() => {
    const pkg = this.package();
    return !pkg.isFree && pkg.discountAmount
      ? formatMoney(pkg.discountAmount, pkg.currency, this.language.current())
      : null;
  });

  protected readonly applications = computed(() =>
    this.package().includedApplications.map((key) => ({
      key,
      label: this.language.labelOr(`permissions.apps.${key}`, key),
    })),
  );

  protected readonly features = computed(() => {
    const language = this.language.current();
    return this.package().features.flatMap((feature) => {
      const name = this.language.pick(feature.nameAr, feature.nameEn) || feature.code;
      if (!name) {
        return [];
      }
      return [
        {
          code: feature.code,
          name,
          limit: feature.limit === null ? null : formatCount(feature.limit, language),
        },
      ];
    });
  });

  protected readonly disabledReason = computed(() => {
    const reason = this.package().disabledReason;
    const fallback = this.translate.instant('onboarding.package.disabled.default') as string;
    this.language.current();
    return reason
      ? this.language.labelOr(`onboarding.package.disabled.${reason}`, fallback)
      : fallback;
  });

  protected readonly actionLabel = computed(() =>
    this.selected() ? 'subscription.packages.selected' : 'subscription.packages.select',
  );
}
