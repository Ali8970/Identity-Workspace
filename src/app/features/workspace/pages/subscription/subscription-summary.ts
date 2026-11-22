import { Component, computed, inject, input } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/i18n/language.service';
import { SubscriptionView } from '../../../../models/subscription.model';
import { PanelSection } from '../../../../shared/ui/panel-section/panel-section';
import { formatDay } from '../../../../shared/utils/format-date-time';
import { formatMoney } from '../../../../shared/utils/format-money';
import { formatDays, formatMonths } from '../../../../shared/utils/format-months';
import { formatCount } from '../../../../shared/utils/format-number';

const DAY_MS = 86_400_000;

/** The status pill colour for an effective status; an unknown status stays neutral. */
function statusTone(status: string): string {
  if (status === 'Active' || status === 'Trial') {
    return 'workspace-status-pill workspace-status-pill--active';
  }
  if (status === 'GracePeriod' || status === 'PastDue' || status === 'PendingActivation') {
    return 'workspace-status-pill workspace-status-pill--pending';
  }
  if (status === 'Suspended' || status === 'Expired' || status === 'Canceled') {
    return 'workspace-status-pill workspace-status-pill--suspended';
  }
  return 'workspace-status-pill';
}

/**
 * The live term as the server reports it: the package bought, what it includes, what was paid
 * and how much of the term is left. Everything is display only.
 */
@Component({
  selector: 'app-subscription-summary',
  imports: [TranslatePipe, PanelSection],
  template: `
    <app-panel-section [title]="'subscription.currentPlan' | translate">
      <div class="flex flex-wrap items-center gap-2">
        <h3 class="m-0 text-[17px] font-bold text-text">{{ name() }}</h3>
        <span [class]="statusClass()">{{ status() }}</span>
      </div>
      @if (applications().length > 0) {
        <ul class="m-0 mt-2 flex list-none flex-wrap gap-1.5 p-0" [attr.aria-label]="'subscription.applications' | translate">
          @for (app of applications(); track app) {
            <li class="rounded-md bg-primary-light px-2 py-0.5 text-[11px] font-semibold text-info-text">{{ app }}</li>
          }
        </ul>
      }

      <dl class="m-0 mt-4 grid grid-cols-4 gap-4 max-w1024:grid-cols-2 max-w480:grid-cols-1">
        <div>
          <dt class="m-0 text-[11px] font-semibold text-text-muted">{{ 'subscription.pricePaid' | translate }}</dt>
          <dd class="mt-1 mb-0 text-[13px] font-semibold text-text">{{ price() }}</dd>
        </div>
        <div>
          <dt class="m-0 text-[11px] font-semibold text-text-muted">{{ 'subscription.term' | translate }}</dt>
          <dd class="mt-1 mb-0 text-[13px] font-semibold text-text">{{ term() }}</dd>
        </div>
        <div>
          <dt class="m-0 text-[11px] font-semibold text-text-muted">{{ 'subscription.ends' | translate }}</dt>
          <dd class="mt-1 mb-0 text-[13px] font-semibold text-text">{{ ends() }}</dd>
        </div>
        <div>
          <dt class="m-0 text-[11px] font-semibold text-text-muted">{{ 'subscription.limits' | translate }}</dt>
          <dd class="mt-1 mb-0 text-[13px] font-semibold text-text">{{ limits() || ('subscription.noLimits' | translate) }}</dd>
        </div>
      </dl>

      @if (progress(); as bar) {
        <div class="mt-4">
          <div
            class="h-2 overflow-hidden rounded-full bg-surface-muted"
            role="progressbar"
            [attr.aria-label]="'subscription.termUsed' | translate"
            aria-valuemin="0"
            aria-valuemax="100"
            [attr.aria-valuenow]="bar.used"
          >
            <div class="h-full rounded-full bg-info" [style.inline-size.%]="bar.used"></div>
          </div>
          <div class="mt-1.5 flex flex-wrap justify-between gap-2 text-[12px] text-text-muted">
            <span>{{ bar.started }}</span>
            <span>{{ bar.left }}</span>
          </div>
        </div>
      }
    </app-panel-section>
  `,
})
export class SubscriptionSummary {
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);

  readonly subscription = input.required<SubscriptionView>();
  /** The time the page was read at, so every figure on it agrees. */
  readonly now = input.required<number>();

  protected readonly name = computed(() =>
    this.language.pick(this.subscription().package.nameAr, this.subscription().package.nameEn),
  );

  protected readonly status = computed(() => {
    this.language.current();
    const status = this.subscription().effectiveStatus;
    return this.language.labelOr(`subscription.status.${status}`, status);
  });

  protected readonly statusClass = computed(() => statusTone(this.subscription().effectiveStatus));

  protected readonly applications = computed(() => {
    this.language.current();
    return this.subscription().includedApplications.map((key) =>
      this.language.labelOr(`permissions.apps.${key}`, key),
    );
  });

  protected readonly price = computed(() => {
    const pkg = this.subscription().package;
    const language = this.language.current();
    if (pkg.isFreeTrial) {
      return this.translate.instant('subscription.freeTrial') as string;
    }
    return pkg.isFree
      ? (this.translate.instant('onboarding.package.free') as string)
      : formatMoney(pkg.price, pkg.currency, language);
  });

  protected readonly term = computed(() => {
    const months = this.subscription().package.durationMonths;
    const language = this.language.current();
    return months === null
      ? (this.translate.instant('subscription.noEnd') as string)
      : formatMonths(this.translate, months, language);
  });

  protected readonly ends = computed(() => {
    const language = this.language.current();
    return this.subscription().package.durationMonths === null
      ? (this.translate.instant('subscription.noEnd') as string)
      : (formatDay(this.subscription().endsAt, language) ?? '');
  });

  /** "Users 5 · Teams 2": the limits the term grants, in the server's feature names. */
  protected readonly limits = computed(() => {
    const language = this.language.current();
    return this.subscription()
      .features.filter((feature) => feature.limit !== null)
      .map(
        (feature) =>
          `${this.language.pick(feature.nameAr, feature.nameEn) || feature.code} ${formatCount(feature.limit ?? 0, language)}`,
      )
      .join(' · ');
  });

  /** How much of a dated term has passed. A permanent term has no bar. */
  protected readonly progress = computed(() => {
    const sub = this.subscription();
    const language = this.language.current();
    const start = Date.parse(sub.startsAt);
    const end = Date.parse(sub.endsAt);
    if (sub.package.durationMonths === null || !(end > start)) {
      return null;
    }
    const now = this.now();
    const used = Math.min(100, Math.max(0, Math.round(((now - start) / (end - start)) * 100)));
    const daysLeft = Math.max(0, Math.ceil((end - now) / DAY_MS));
    return {
      used,
      started: this.translate.instant('subscription.started', {
        date: formatDay(sub.startsAt, language),
      }) as string,
      left: this.translate.instant('subscription.timeLeft', {
        days: formatDays(this.translate, daysLeft, language),
      }) as string,
    };
  });
}
