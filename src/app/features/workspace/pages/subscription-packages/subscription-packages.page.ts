import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { SessionStore } from '../../../../core/auth/session.store';
import { clientError, failureStatus } from '../../../../core/error/error.model';
import { GlobalErrorService } from '../../../../core/error/global-error.service';
import { LanguageService } from '../../../../core/i18n/language.service';
import { PERMISSIONS } from '../../../../constants/app.constants';
import {
  AvailablePackageView,
  CurrentSubscriptionView,
} from '../../../../models/subscription.model';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { ErrorPanel } from '../../../../shared/ui/error-panel/error-panel';
import { PageHeader } from '../../../../shared/ui/page-header/page-header';
import { skeletonState } from '../../../../shared/ui/skeleton/skeleton-state';
import { formatDay } from '../../../../shared/utils/format-date-time';
import { formatMoney } from '../../../../shared/utils/format-money';
import { sortPackagesByDisplayOrder } from '../../../../shared/utils/package-display-order';
import { valueOr } from '../../../../shared/utils/resource-value';
import { SubscriptionPurchase } from '../../services/subscription-purchase.service';
import { SubscriptionService } from '../../services/subscription.service';
import { nextPackageIndex, packageKeyDirection } from './subscription-package-keyboard';
import { SubscriptionPackagePlan } from './subscription-package-plan';
import { SubscriptionPackagesSkeleton } from './subscription-packages.skeleton';

/**
 * Choosing a package from the workspace — the way out of a free trial, or back in after a term
 * ran out. Which packages can be picked is the server's verdict (`isAvailable`), and whether
 * the next step is free or paid is decided by the purchase response, not by the catalogue.
 *
 * While a paid (or free, non-trial) term is still running the server accepts no other package —
 * only renewing that term, which lives on the Subscription page — so the page says so instead of
 * offering choices that can only be refused.
 */
@Component({
  selector: 'app-subscription-packages-page',
  imports: [
    TranslatePipe,
    RouterLink,
    PageHeader,
    ErrorPanel,
    EmptyState,
    SubscriptionPackagesSkeleton,
    SubscriptionPackagePlan,
  ],
  template: `
    <div>
      <a
        routerLink="/subscription"
        class="mb-3 inline-flex w-fit items-center gap-1 text-[13px] font-semibold text-info-text no-underline hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-info"
      >
        <svg
          class="size-3.5 rtl:-scale-x-100"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path d="M15 6 9 12l6 6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        {{ 'subscription.backToSubscription' | translate }}
      </a>
      <app-page-header
        [title]="'subscription.packages.title' | translate"
        [description]="'subscription.packages.lead' | translate"
      />

      @if (!canManage()) {
        <app-error-panel
          [title]="'subscription.packages.noAccess' | translate"
          [detail]="'subscription.askOwner' | translate"
        />
      } @else if (showSkeleton()) {
        <app-subscription-packages-skeleton [label]="'subscription.packages.loading' | translate" />
      } @else if (lockedDetail(); as detail) {
        <app-empty-state
          [title]="'subscription.packages.lockedTitle' | translate"
          [detail]="detail"
          [actionLabel]="'subscription.backToSubscription' | translate"
          (action)="backToSubscription()"
        />
      } @else if (loadFailed()) {
        <app-error-panel
          [title]="
            (loadDenied() ? 'subscription.packages.noAccess' : 'subscription.packages.loadFailed')
              | translate
          "
          [detail]="loadDenied() ? ('subscription.askOwner' | translate) : undefined"
          [retryLabel]="loadDenied() ? undefined : ('common.retry' | translate)"
          (retry)="packages.reload()"
        />
      } @else if (list().length === 0) {
        <app-empty-state
          [title]="'subscription.packages.emptyTitle' | translate"
          [detail]="'subscription.packages.emptyBody' | translate"
        />
      } @else {
        @if (highlightKey(); as key) {
          <p class="m-0 mb-4 max-w-2xl text-[13px] leading-5 text-text-muted">
            {{ key | translate }}
          </p>
        }
        <div
          #plans
          class="grid grid-cols-3 items-stretch gap-4 max-w1024:grid-cols-2 max-w768:grid-cols-1"
          role="radiogroup"
          tabindex="-1"
          aria-labelledby="main-content-header"
          (keydown)="onPackageKeydown($event)"
        >
          @for (pkg of list(); track pkg.packageId; let index = $index) {
            <app-subscription-package-plan
              [package]="pkg"
              [selected]="selectedId() === pkg.packageId"
              [busy]="starting()"
              [tabIndex]="pkg.packageId === tabStop() ? 0 : -1"
              [position]="index + 1"
              [setSize]="list().length"
              (chosen)="choose($event.packageId)"
            />
          }
        </div>

        <div
          #decision
          class="mt-4 rounded-[10px] border-[1.468px] border-solid border-border-button bg-surface px-4 py-3 shadow-shell-card"
        >
          <div
            class="flex flex-wrap items-center justify-between gap-3 max-w768:flex-col max-w768:items-stretch"
          >
            <div class="min-w-0">
              <p class="m-0 text-[14px] font-bold text-text">
                {{ selected() ? chosenName() : ('subscription.packages.hintNone' | translate) }}
              </p>
              <p class="m-0 mt-0.5 text-[12px] leading-5 text-text-muted" aria-live="polite">
                @if (selected()) {
                  <span class="font-semibold text-text tabular-nums">{{ chosenPrice() }}</span>
                  <span aria-hidden="true"> · </span>
                  {{ hint() | translate }}
                } @else {
                  {{ 'subscription.packages.compareHint' | translate }}
                }
              </p>
            </div>
            <button
              type="button"
              data-ui="packages-continue"
              [class]="continueButton"
              [disabled]="selected() === null || starting()"
              [attr.aria-busy]="starting()"
              (click)="continue()"
            >
              {{ (starting() ? 'common.working' : action()) | translate }}
            </button>
          </div>
        </div>
      }
    </div>
  `,
})
export class SubscriptionPackagesPage {
  private readonly subscriptions = inject(SubscriptionService);
  private readonly purchase = inject(SubscriptionPurchase);
  private readonly session = inject(SessionStore);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);
  private readonly globalErrors = inject(GlobalErrorService);
  private readonly plans = viewChild<ElementRef<HTMLElement>>('plans');
  private readonly decision = viewChild<ElementRef<HTMLElement>>('decision');

  protected readonly continueButton =
    'btn-primary inline-flex h-10 min-w-40 cursor-pointer items-center justify-center rounded-lg border-0 px-4 text-[13px] font-semibold text-on-primary disabled:cursor-not-allowed disabled:opacity-50 max-w768:w-full';

  protected readonly canManage = computed(() =>
    this.session.hasPermission(PERMISSIONS.subscriptionsManage),
  );

  protected readonly packages = rxResource({
    params: () => (this.canManage() ? this.session.currentTenant()?.tenantMembershipId : undefined),
    stream: () => this.subscriptions.loadPackages(),
    defaultValue: [] as AvailablePackageView[],
  });

  /** The live term: a running non-trial term means no other package can be bought. */
  protected readonly current = rxResource<CurrentSubscriptionView | null, string | undefined>({
    params: () => (this.canManage() ? this.session.currentTenant()?.tenantMembershipId : undefined),
    stream: () => this.subscriptions.loadCurrent(),
    defaultValue: null as CurrentSubscriptionView | null,
  });

  /**
   * Set while a paid or free term is running (a free trial can always move to a package). A
   * failed read of the term never blocks the page: the server still has the last word.
   */
  protected readonly lockedDetail = computed(() => {
    const term = valueOr(this.current, null)?.subscription ?? null;
    if (term === null || term.type === 'FreeTrial' || !term.allowsAccess) {
      return null;
    }
    const language = this.language.current();
    return this.translate.instant('subscription.packages.lockedBody', {
      name: this.language.pick(term.package.nameAr, term.package.nameEn),
      date: formatDay(term.endsAt, language),
    }) as string;
  });

  /** `displayOrder` from the catalogue. A shared number keeps the order the API sent. */
  protected readonly list = computed(() => sortPackagesByDisplayOrder(valueOr(this.packages, [])));
  protected readonly showSkeleton = skeletonState(
    () => this.packages.isLoading() || this.current.isLoading(),
  );
  protected readonly loadFailed = computed(() => this.packages.status() === 'error');
  protected readonly loadDenied = computed(() => failureStatus(this.packages.error()) === 403);

  protected readonly selectedId = signal<string | null>(null);
  protected readonly selected = computed(
    () => this.list().find((pkg) => pkg.packageId === this.selectedId()) ?? null,
  );
  protected readonly starting = signal(false);

  /** One sentence for a package Brooch suggested. It is never pre-selected. */
  protected readonly highlightKey = computed(() => {
    const pkg = this.list().find((item) => item.isPrivate || item.isRecommended);
    if (!pkg) {
      return null;
    }
    return pkg.isPrivate
      ? 'onboarding.package.recommended.exclusiveMessage'
      : 'onboarding.package.recommended.message';
  });

  /** The single tab stop: the choice, or the first package that can be picked. */
  protected readonly tabStop = computed(() => {
    const available = this.list().filter((pkg) => pkg.isAvailable);
    const selected = this.selectedId();
    if (selected && available.some((pkg) => pkg.packageId === selected)) {
      return selected;
    }
    return available[0]?.packageId ?? null;
  });

  /** The catalogue's `requiresPayment` only picks the wording; the purchase response decides. */
  protected readonly action = computed(() =>
    this.selected()?.requiresPayment
      ? 'subscription.packages.toPayment'
      : 'subscription.packages.start',
  );
  protected readonly hint = computed(() => {
    const pkg = this.selected();
    if (pkg === null) {
      return 'subscription.packages.hintNone';
    }
    return pkg.requiresPayment ? 'subscription.packages.hintPay' : 'subscription.packages.hintFree';
  });

  protected readonly chosenName = computed(() => {
    const pkg = this.selected();
    return pkg ? this.language.pick(pkg.nameAr, pkg.nameEn) : '';
  });

  protected readonly chosenPrice = computed(() => {
    const pkg = this.selected();
    if (pkg === null) {
      return '';
    }
    const language = this.language.current();
    return pkg.isFree
      ? (this.translate.instant('onboarding.package.free') as string)
      : formatMoney(pkg.price, pkg.currency, language);
  });

  protected choose(packageId: string): void {
    this.selectedId.set(packageId);
    queueMicrotask(() => {
      const bar = this.decision()?.nativeElement;
      if (typeof bar?.scrollIntoView === 'function') {
        bar.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  protected onPackageKeydown(event: KeyboardEvent): void {
    const direction = packageKeyDirection(event.key, this.language.current() === 'ar');
    if (direction === null) {
      return;
    }
    const available = this.list().filter((pkg) => pkg.isAvailable);
    if (available.length === 0) {
      return;
    }
    event.preventDefault();
    const current = available.findIndex((pkg) => pkg.packageId === this.selectedId());
    const packageId = available[nextPackageIndex(current, available.length, direction)]?.packageId;
    if (!packageId) {
      return;
    }
    this.selectedId.set(packageId);
    queueMicrotask(() => this.focusPackage(packageId));
  }

  protected async continue(): Promise<void> {
    const pkg = this.selected();
    if (pkg === null || this.starting()) {
      return;
    }
    this.starting.set(true);
    const outcome = await this.purchase.start(pkg.packageId);
    if (outcome.kind === 'leaving') {
      return;
    }
    this.starting.set(false);
    if (outcome.code === 'SubscriptionOperation.AlreadyPending') {
      void this.router.navigate(['/subscription']);
      return;
    }
    if (outcome.code === 'SubscriptionApplication.TenantAlreadyHasActiveSubscription') {
      // The server's own text is technical; say it plainly and re-read the term so the page
      // switches to the explanation, which stays after the banner is gone.
      this.globalErrors.show(
        clientError(
          outcome.code,
          this.translate.instant('subscription.packages.lockedRefused') as string,
        ),
      );
      this.selectedId.set(null);
      this.current.reload();
    }
  }

  protected backToSubscription(): void {
    void this.router.navigate(['/subscription']);
  }

  private focusPackage(packageId: string): void {
    const root = this.plans()?.nativeElement;
    const button = root?.querySelector<HTMLButtonElement>(
      `[data-package-id="${CSS.escape(packageId)}"]`,
    );
    button?.focus();
  }
}
