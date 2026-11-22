import { Component, computed, inject, input, output } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/i18n/language.service';
import {
  PendingOperationView,
  SubscriptionRenewalPreviewView,
  SubscriptionView,
} from '../../../../models/subscription.model';
import { PanelSection } from '../../../../shared/ui/panel-section/panel-section';
import { Skeleton } from '../../../../shared/ui/skeleton/skeleton';
import { formatDay } from '../../../../shared/utils/format-date-time';
import { formatMoney } from '../../../../shared/utils/format-money';
import { formatMonths } from '../../../../shared/utils/format-months';
import { RenewalPanelState } from '../../models/workspace-feature.model';
import { RenewalChanges } from './renewal-changes';
import { renewalEndsAt } from './renewal-end';

/**
 * Renewing the current term. The state comes from the server's flags only — `pendingOperation`,
 * `canRenew`, `blockedReason` and the term's type — never from a price or a date worked out here.
 */
@Component({
  selector: 'app-renewal-panel',
  imports: [TranslatePipe, PanelSection, Skeleton, RenewalChanges],
  template: `
    <app-panel-section [title]="title()" [description]="lead()">
      @if (badge(); as text) {
        <span panelActions [class]="badgeClass()">{{ text }}</span>
      }

      @switch (state()) {
        @case ('pending') {
          <p class="m-0 text-[13px] text-text">{{ 'subscription.pendingText' | translate }}</p>
          @if (canManage()) {
            <div class="mt-3">
              <button type="button" [class]="primaryButton" (click)="continuePayment.emit()">
                {{ 'subscription.continuePayment' | translate }}
              </button>
            </div>
          }
        }
        @case ('loading') {
          <span class="visually-hidden">{{ 'subscription.renewalLoading' | translate }}</span>
          <div class="flex flex-col gap-2" aria-hidden="true">
            <app-skeleton variant="text" width="14rem" />
            <app-skeleton variant="title" width="8rem" />
            <app-skeleton variant="button" width="10rem" />
          </div>
        }
        @case ('failed') {
          <p class="m-0 text-[13px] text-text">{{ 'subscription.renewalFailed' | translate }}</p>
          <div class="mt-3">
            <button type="button" [class]="secondaryButton" (click)="retry.emit()">
              {{ 'common.retry' | translate }}
            </button>
          </div>
        }
        @case ('trial') {
          <p class="m-0 text-[13px] text-text">{{ blockedText() }}</p>
          @if (canManage()) {
            <div class="mt-3">
              <button type="button" [class]="primaryButton" (click)="choosePackage.emit()">
                {{ 'subscription.choosePackage' | translate }}
              </button>
            </div>
          } @else {
            <p class="m-0 mt-2 text-[12px] text-text-muted">{{ 'subscription.askOwner' | translate }}</p>
          }
        }
        @case ('permanent') {
          <p class="m-0 text-[13px] text-text">{{ 'subscription.permanentText' | translate }}</p>
        }
        @case ('inactive') {
          <p class="m-0 text-[13px] text-text">{{ blockedText() }}</p>
        }
        @case ('blocked') {
          <p class="m-0 text-[13px] text-text">{{ 'subscription.blockedText' | translate }}</p>
        }
        @default {
          <div class="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p class="m-0 text-[12px] font-semibold text-text-muted">{{ priceLabel() }}</p>
              <p class="m-0 mt-0.5 text-[22px] font-extrabold text-text tabular-nums">{{ price() }}</p>
              <p class="m-0 text-[12px] text-text-muted">{{ 'subscription.priceNote' | translate }}</p>
            </div>
            @if (canManage()) {
              <button
                type="button"
                [class]="primaryButton"
                [disabled]="state() !== 'open' || busy()"
                [attr.aria-busy]="busy()"
                (click)="renew.emit()"
              >
                {{ cta() }}
              </button>
            }
          </div>
          @if (!canManage()) {
            <p class="m-0 mt-3 text-[12px] text-text-muted">{{ 'subscription.askOwner' | translate }}</p>
          }
          @if (preview(); as view) {
            <app-renewal-changes [preview]="view" />
          }
        }
      }
    </app-panel-section>
  `,
})
export class RenewalPanel {
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);

  readonly subscription = input.required<SubscriptionView>();
  readonly preview = input<SubscriptionRenewalPreviewView | null>(null);
  readonly previewLoading = input(false);
  readonly previewFailed = input(false);
  readonly pending = input<PendingOperationView | null>(null);
  readonly canManage = input(false);
  readonly busy = input(false);
  readonly now = input.required<number>();

  readonly renew = output<void>();
  readonly continuePayment = output<void>();
  readonly retry = output<void>();
  readonly choosePackage = output<void>();

  protected readonly primaryButton =
    'btn-primary inline-flex h-9 cursor-pointer items-center rounded-lg border-0 px-3.5 text-[13px] font-semibold text-on-primary disabled:cursor-not-allowed disabled:opacity-50';
  protected readonly secondaryButton =
    'inline-flex h-9 cursor-pointer items-center rounded-lg border-[1.468px] border-border-button bg-surface px-3.5 text-[13px] font-semibold text-text hover:bg-surface-muted';

  protected readonly state = computed((): RenewalPanelState => {
    if (this.pending() !== null) {
      return 'pending';
    }
    const preview = this.preview();
    if (preview === null) {
      return this.previewFailed() && !this.previewLoading() ? 'failed' : 'loading';
    }
    if (preview.canRenew) {
      return 'open';
    }
    switch (preview.blockedReason) {
      case 'renewalNotYetAllowed':
        return 'notYet';
      case 'packageInactive':
      case 'packageUnavailable':
        return 'inactive';
      case 'notRenewable':
        if (this.subscription().type === 'FreeTrial') {
          return 'trial';
        }
        return this.subscription().package.durationMonths === null ? 'permanent' : 'blocked';
      default:
        return 'blocked';
    }
  });

  private readonly name = computed(() =>
    this.language.pick(this.subscription().package.nameAr, this.subscription().package.nameEn),
  );

  private readonly renewalMonths = computed(
    () => this.preview()?.renewal?.durationMonths ?? null,
  );

  /** When the renewal would end — for the lead and the confirmation. */
  private readonly newEnd = computed(() => {
    const months = this.renewalMonths();
    return months === null ? null : renewalEndsAt(this.subscription().endsAt, months, this.now());
  });

  protected readonly title = computed(() => {
    this.language.current();
    return this.state() === 'trial'
      ? (this.translate.instant('subscription.trialTitle') as string)
      : (this.translate.instant('subscription.renewTitle', { name: this.name() }) as string);
  });

  protected readonly lead = computed(() => {
    const state = this.state();
    const months = this.renewalMonths();
    const end = this.newEnd();
    if ((state !== 'open' && state !== 'notYet') || months === null || end === null) {
      return null;
    }
    const language = this.language.current();
    return this.translate.instant('subscription.renewLead', {
      term: formatMonths(this.translate, months, language),
      date: formatDay(end, language),
    }) as string;
  });

  protected readonly badge = computed(() => {
    const language = this.language.current();
    switch (this.state()) {
      case 'pending':
        return this.translate.instant('subscription.badge.pending') as string;
      case 'open':
        return this.translate.instant('subscription.badge.open') as string;
      case 'notYet':
        return this.translate.instant('subscription.badge.soon', {
          date: formatDay(this.preview()?.renewalOpensAt, language),
        }) as string;
      case 'trial':
      case 'permanent':
      case 'inactive':
      case 'blocked':
        return this.translate.instant('subscription.badge.blocked') as string;
      default:
        return null;
    }
  });

  protected readonly badgeClass = computed(() => {
    const state = this.state();
    if (state === 'open') {
      return 'workspace-status-pill workspace-status-pill--active';
    }
    return state === 'pending'
      ? 'workspace-status-pill workspace-status-pill--pending'
      : 'workspace-status-pill';
  });

  protected readonly blockedText = computed(() => {
    const language = this.language.current();
    const date = formatDay(this.subscription().endsAt, language);
    return this.state() === 'trial'
      ? (this.translate.instant('subscription.trialText', { date }) as string)
      : (this.translate.instant('subscription.inactiveText', { name: this.name(), date }) as string);
  });

  protected readonly priceLabel = computed(() => {
    const months = this.renewalMonths();
    const language = this.language.current();
    return months === null
      ? (this.translate.instant('subscription.renewalPrice') as string)
      : (this.translate.instant('subscription.renewalPriceFor', {
          term: formatMonths(this.translate, months, language),
        }) as string);
  });

  /**
   * The renewal's price. The preview carries no free/paid flag, so a zero price reads "Free" here; whether a payment
   * is due is decided by the purchase response (`requiresPayment`), never by this text.
   */
  protected readonly price = computed(() => {
    const renewal = this.preview()?.renewal;
    const language = this.language.current();
    if (!renewal) {
      return '';
    }
    return renewal.price > 0
      ? formatMoney(renewal.price, renewal.currency, language)
      : (this.translate.instant('onboarding.package.free') as string);
  });

  protected readonly cta = computed(() => {
    const language = this.language.current();
    if (this.state() === 'notYet') {
      return this.translate.instant('subscription.renewFrom', {
        date: formatDay(this.preview()?.renewalOpensAt, language),
      }) as string;
    }
    const renewal = this.preview()?.renewal;
    return renewal && renewal.price > 0
      ? (this.translate.instant('subscription.renewFor', { price: this.price() }) as string)
      : (this.translate.instant('subscription.renewFree') as string);
  });
}
