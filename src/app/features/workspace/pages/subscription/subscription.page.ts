import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { SessionStore } from '../../../../core/auth/session.store';
import { failureStatus } from '../../../../core/error/error.model';
import { LanguageService } from '../../../../core/i18n/language.service';
import { PERMISSIONS } from '../../../../constants/app.constants';
import { ConfirmDialog } from '../../../../shared/ui/confirm-dialog/confirm-dialog';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { ErrorPanel } from '../../../../shared/ui/error-panel/error-panel';
import { PageHeader } from '../../../../shared/ui/page-header/page-header';
import { skeletonState } from '../../../../shared/ui/skeleton/skeleton-state';
import { ToastService } from '../../../../shared/ui/toast/toast.service';
import { formatDay } from '../../../../shared/utils/format-date-time';
import { formatMoney } from '../../../../shared/utils/format-money';
import { SubscriptionPurchase } from '../../services/subscription-purchase.service';
import { SubscriptionService } from '../../services/subscription.service';
import { RenewalPanel } from './renewal-panel';
import { renewalEndsAt } from './renewal-end';
import { SubscriptionSkeleton } from './subscription.skeleton';
import { SubscriptionSummary } from './subscription-summary';

/** Codes that mean the page is out of date: read it again rather than leave a stale offer. */
const STALE_CODES: readonly string[] = [
  'Subscription.Renewal.NotYetAllowed',
  'SubscriptionOperation.AlreadyPending',
  'SubscriptionApplication.TenantAlreadyHasActiveSubscription',
];

/**
 * The company's subscription: the live term, and renewing it. Reading needs
 * `subscription.subscriptions.read`; renewing, continuing a payment and changing a free trial
 * need `.manage` (the owner). The API enforces both — the buttons only follow.
 */
@Component({
  selector: 'app-subscription-page',
  imports: [
    TranslatePipe,
    PageHeader,
    ErrorPanel,
    EmptyState,
    ConfirmDialog,
    SubscriptionSkeleton,
    SubscriptionSummary,
    RenewalPanel,
  ],
  template: `
    <div>
      <app-page-header
        [title]="'subscription.title' | translate"
        [description]="'subscription.lead' | translate"
      />

      @if (showSkeleton()) {
        <app-subscription-skeleton [label]="'subscription.loading' | translate" />
      } @else if (loadFailed()) {
        <app-error-panel
          [title]="(loadDenied() ? 'subscription.noAccess' : 'subscription.loadFailed') | translate"
          [detail]="(loadDenied() ? 'subscription.noAccessBody' : 'subscription.loadFailedBody') | translate"
          [retryLabel]="loadDenied() ? undefined : ('common.retry' | translate)"
          (retry)="current.reload()"
        />
      } @else if (subscription(); as sub) {
        <div class="flex flex-col gap-4">
          <app-subscription-summary [subscription]="sub" [now]="now" />
          <app-renewal-panel
            [subscription]="sub"
            [preview]="previewValue()"
            [previewLoading]="preview.isLoading()"
            [previewFailed]="preview.status() === 'error'"
            [pending]="pending()"
            [canManage]="canManage()"
            [busy]="starting()"
            [now]="now"
            (renew)="confirming.set(true)"
            (continuePayment)="resumePayment()"
            (retry)="preview.reload()"
            (choosePackage)="choosePackage()"
          />
        </div>
      } @else {
        <app-empty-state
          [title]="'subscription.noneTitle' | translate"
          [detail]="(canManage() ? 'subscription.noneBody' : 'subscription.askOwner') | translate"
          [actionLabel]="canManage() ? ('subscription.choosePackage' | translate) : undefined"
          (action)="choosePackage()"
        />
      }
    </div>

    @if (confirming()) {
      <app-confirm-dialog
        title="subscription.confirm.title"
        [body]="confirmBody()"
        [bodyParams]="confirmParams()"
        confirmLabel="subscription.confirm.action"
        [busy]="starting()"
        (confirmed)="renew()"
        (cancelled)="confirming.set(false)"
      />
    }
  `,
})
export class SubscriptionPage {
  private readonly subscriptions = inject(SubscriptionService);
  private readonly purchase = inject(SubscriptionPurchase);
  private readonly session = inject(SessionStore);
  private readonly language = inject(LanguageService);
  private readonly toasts = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  /** One clock for the whole page, so the summary, the panel and the dialog agree. */
  protected readonly now = Date.now();

  protected readonly current = rxResource({
    params: () => this.session.currentTenant()?.tenantMembershipId,
    stream: () => this.subscriptions.loadCurrent(),
  });

  protected readonly subscription = computed(() =>
    this.current.hasValue() ? (this.current.value()?.subscription ?? null) : null,
  );

  protected readonly pending = computed(() =>
    this.current.hasValue() ? (this.current.value()?.pendingOperation ?? null) : null,
  );

  /** Asked for only once there is a term to renew; a company with none has nothing to preview. */
  protected readonly preview = rxResource({
    params: () => this.subscription()?.subscriptionId,
    stream: () => this.subscriptions.loadRenewalPreview(),
  });

  protected readonly previewValue = computed(() =>
    this.preview.hasValue() ? (this.preview.value() ?? null) : null,
  );

  protected readonly showSkeleton = skeletonState(() => this.current.isLoading());
  protected readonly loadFailed = computed(() => this.current.status() === 'error');
  /** A refusal: say so instead of offering a retry that can only be refused again. */
  protected readonly loadDenied = computed(() => failureStatus(this.current.error()) === 403);

  protected readonly canManage = computed(() =>
    this.session.hasPermission(PERMISSIONS.subscriptionsManage),
  );

  protected readonly confirming = signal(false);
  protected readonly starting = signal(false);

  /** Wording only: the preview has no payment flag; the purchase response decides whether a card is needed. */
  protected readonly confirmBody = computed(() =>
    (this.previewValue()?.renewal?.price ?? 0) > 0
      ? 'subscription.confirm.paidBody'
      : 'subscription.confirm.freeBody',
  );

  protected readonly confirmParams = computed(() => {
    const renewal = this.previewValue()?.renewal;
    const sub = this.subscription();
    const language = this.language.current();
    const end =
      sub && renewal?.durationMonths ? renewalEndsAt(sub.endsAt, renewal.durationMonths, this.now) : null;
    return {
      name: sub ? this.language.pick(sub.package.nameAr, sub.package.nameEn) : '',
      price: renewal ? formatMoney(renewal.price, renewal.currency, language) : '',
      date: formatDay(end, language) ?? '',
    };
  });

  constructor() {
    // A free purchase reloads this page once it is active; say so once, then drop the flag.
    if (this.route.snapshot.queryParamMap.get('updated') === '1') {
      this.toasts.show({
        tone: 'success',
        titleKey: 'subscription.updated.title',
        messageKey: 'subscription.updated.body',
      });
      void this.router.navigate([], { queryParams: {}, replaceUrl: true });
    }
  }

  /** Renewing is buying the same package again; the server makes it a renewal. */
  protected async renew(): Promise<void> {
    const packageId = this.previewValue()?.renewal?.packageId;
    if (!packageId || this.starting()) {
      return;
    }
    this.starting.set(true);
    const outcome = await this.purchase.start(packageId);
    if (outcome.kind === 'leaving') {
      return;
    }
    this.starting.set(false);
    this.confirming.set(false);
    if (outcome.code !== null && STALE_CODES.includes(outcome.code)) {
      this.current.reload();
      this.preview.reload();
    }
  }

  protected resumePayment(): void {
    const pending = this.pending();
    if (pending !== null) {
      this.purchase.resume(pending);
    }
  }

  protected choosePackage(): void {
    void this.router.navigate(['/subscription/packages']);
  }
}
