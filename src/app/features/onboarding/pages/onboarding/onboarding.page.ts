import { Component, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { skeletonState } from '../../../../shared/ui/skeleton/skeleton-state';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { FormField, form, required, requiredError, submit, validate } from '@angular/forms/signals';
import { injectFocusFirstInvalid } from '../../../../shared/utils/focus-first-invalid';
import { firstValueFrom, forkJoin, map, of } from 'rxjs';
import { SessionStore } from '../../../../core/auth/session.store';
import {
  BroochError,
  clientError,
  failureStatus,
  isHandledApiError,
} from '../../../../core/error/error.model';
import { GlobalErrorService } from '../../../../core/error/global-error.service';
import { hasSubscription } from '../../../../enums/domain.enums';
import { LanguageService } from '../../../../core/i18n/language.service';
import { AvailablePackageView, PendingOperationView } from '../../../../models/subscription.model';
import { AuthLayout } from '../../../../shared/ui/auth-layout/auth-layout';
import { BusyOverlay } from '../../../../shared/ui/busy-overlay/busy-overlay';
import { ErrorPanel } from '../../../../shared/ui/error-panel/error-panel';
import { durationLabel } from '../../../../shared/utils/format-duration';
import { valueOr } from '../../../../shared/utils/resource-value';
import { OnboardingStep } from '../../models/onboarding-feature.model';
import { CheckoutStore } from '../../services/checkout.store';
import { OnboardingCompletion } from '../../services/onboarding-completion.service';
import { OnboardingService } from '../../services/onboarding.service';
import { OnboardingStepper } from '../../ui/onboarding-stepper';
import { PackageCard } from '../../ui/package-card';
import { RecommendedPackageCard } from '../../ui/recommended-package-card';
import { OnboardingSkeleton } from './onboarding.skeleton';

/**
 * What the server says about this tenant's purchase, read on entry to the package step.
 * `GET /subscriptions/current` is the authority — never a stored wizard position.
 */
interface PackageStepData {
  packages: AvailablePackageView[];
  subscribed: boolean;
  pending: PendingOperationView | null;
}

/** Nothing to load on the company step; `rxResource` still needs a stream. */
const NO_PACKAGE_STEP: PackageStepData = { packages: [], subscribed: false, pending: null };

/**
 * The first two onboarding steps: company profile, then package choice.
 *
 * The package step reads `GET /subscriptions/available-packages` — the priced, per-tenant
 * catalogue — and its single action is `POST /subscriptions`. That call, and nothing before
 * it, decides whether a card is needed: the response's `requiresPayment` is the authority, not
 * the catalogue row the user clicked and certainly not its price.
 *
 * Paying happens on `/onboarding/payment`; the result screens live on their own routes so a
 * verified payment cannot be bounced away by `onboardingCompleteGuard`.
 */
@Component({
  selector: 'app-onboarding-page',
  imports: [
    TranslatePipe,
    FormField,
    AuthLayout,
    RouterLink,
    BusyOverlay,
    ErrorPanel,
    OnboardingSkeleton,
    OnboardingStepper,
    PackageCard,
    RecommendedPackageCard,
  ],
  host: {
    class: 'auth-page-host',
    '[class.auth-page-host--wide]': "step() === 'package'",
    '(window:pageshow)': 'onPageShow($event)',
    '(window:focus)': 'onPageShow($event)',
  },
  template: `
    <app-auth-layout>
      <header class="auth-form__head">
        <h1 class="auth-form__title" id="main-content-header" tabindex="-1">
          {{ 'onboarding.title' | translate }}
        </h1>
        <p class="auth-form__lead">{{ 'onboarding.subtitle' | translate }}</p>
      </header>

      <app-onboarding-stepper [current]="step()" />

      @if (showSkeleton()) {
        <app-onboarding-skeleton [step]="step()" [label]="'onboarding.loading' | translate" />
      } @else if (loadFailed()) {
        <app-error-panel
          [title]="(loadDenied() ? 'common.noAccess' : 'common.loadFailed') | translate"
          [detail]="loadDenied() ? ('common.noAccessBody' | translate) : undefined"
          [retryLabel]="loadDenied() ? undefined : ('common.retry' | translate)"
          (retry)="reload()"
        />
      } @else if (step() === 'company') {
        <form class="auth-form auth-form--register" (submit)="saveCompany($event)" novalidate>
          <section class="auth-form__section" aria-labelledby="onboarding-company-heading">
            <h2 class="auth-form__section-title" id="onboarding-company-heading">
              {{ 'onboarding.companyTitle' | translate }}
            </h2>
            <p class="auth-form__section-lead">{{ 'onboarding.companyHint' | translate }}</p>

            <div class="auth-field">
              <label class="auth-field__label" for="onboarding-ar">
                {{ 'onboarding.arabicName' | translate }}
              </label>
              <div class="auth-field__control">
                <span class="auth-field__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                    <path d="M4 21V8l8-4 8 4v13" />
                    <path d="M9 21V12h6v9" />
                  </svg>
                </span>
                <input
                  id="onboarding-ar"
                  class="auth-field__input"
                  [class.auth-field__input--invalid]="arabicInvalid()"
                  [attr.aria-describedby]="arabicInvalid() ? 'onboarding-ar-error' : null"
                  type="text"
                  [attr.dir]="uiDir()"
                  [attr.lang]="language.current()"
                  autocomplete="organization"
                  [placeholder]="'onboarding.arabicNamePlaceholder' | translate"
                  [formField]="companyForm.arabicCompanyName"
                />
              </div>
              @if (arabicInvalid()) {
                <p class="auth-field__error" id="onboarding-ar-error">
                  {{ 'onboarding.arabicNameRequired' | translate }}
                </p>
              }
            </div>

            <div class="auth-field">
              <label class="auth-field__label" for="onboarding-en">
                {{ 'onboarding.englishName' | translate }}
              </label>
              <div class="auth-field__control">
                <span class="auth-field__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                    <path d="M4 21V8l8-4 8 4v13" />
                    <path d="M9 21V12h6v9" />
                  </svg>
                </span>
                <input
                  id="onboarding-en"
                  class="auth-field__input"
                  [class.auth-field__input--invalid]="englishInvalid()"
                  [attr.aria-describedby]="englishInvalid() ? 'onboarding-en-error' : null"
                  type="text"
                  [attr.dir]="uiDir()"
                  [attr.lang]="language.current()"
                  autocomplete="organization"
                  [placeholder]="'onboarding.englishNamePlaceholder' | translate"
                  [formField]="companyForm.englishCompanyName"
                />
              </div>
              @if (englishInvalid()) {
                <p class="auth-field__error" id="onboarding-en-error">
                  {{ 'onboarding.englishNameRequired' | translate }}
                </p>
              }
            </div>
          </section>

          <button
            class="btn-primary auth-form__submit inline-flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border-0 px-4 text-[13px] font-semibold text-on-primary disabled:cursor-not-allowed disabled:opacity-50"
            type="submit"
            [disabled]="busy()"
            [attr.aria-busy]="busy()"
          >
            {{ 'onboarding.continue' | translate }}
          </button>
        </form>
      } @else {
        <section aria-labelledby="onboarding-package-heading">
          <h2 class="auth-form__section-title" id="onboarding-package-heading">
            {{ 'onboarding.packageTitle' | translate }}
          </h2>
          <p class="auth-form__section-lead">{{ 'onboarding.packageHint' | translate }}</p>

          @if (pendingOperation(); as pending) {
            <div class="auth-status auth-status--warning" role="status">
              <span class="auth-status__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7.5V12l3 2" />
                </svg>
              </span>
              <span class="auth-status__body">
                {{ 'onboarding.pending.body' | translate: { package: pendingPackageName() } }}
                <span class="auth-status__hint">
                  {{ 'onboarding.pending.locked' | translate }}
                  @if (pendingExpiry(); as expiry) {
                    {{ expiry.key | translate: expiry.params }}
                  }
                </span>
                <button
                  class="auth-form__link auth-status__action"
                  type="button"
                  (click)="continuePendingPayment()"
                >
                  {{ 'onboarding.pending.continuePayment' | translate }}
                </button>
              </span>
            </div>
          }

          @if (packages().length === 0) {
            <p class="auth-form__info auth-form__info--inline" role="status">
              {{ 'onboarding.noPackages' | translate }}
            </p>
          } @else {
            <div
              class="auth-package-list"
              role="radiogroup"
              aria-labelledby="onboarding-package-heading"
            >
              @if (recommendedPackage(); as recommended) {
                <app-recommended-package-card
                  [package]="recommended"
                  [selected]="selectedPackageId() === recommended.packageId"
                  [busy]="busy()"
                  (chosen)="selectPackage($event)"
                />
              }
              @for (pkg of otherPackages(); track pkg.packageId) {
                <app-package-card
                  [package]="pkg"
                  [selected]="selectedPackageId() === pkg.packageId"
                  [busy]="busy()"
                  (chosen)="selectPackage($event)"
                />
              }
            </div>

            <p class="auth-form__info auth-form__info--inline">
              {{ checkoutHint() | translate }}
            </p>

            <button
              class="btn-primary auth-form__submit inline-flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border-0 px-4 text-[13px] font-semibold text-on-primary disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              [disabled]="!canContinue()"
              [attr.aria-busy]="busy()"
              (click)="continueCheckout()"
            >
              <span class="auth-form__submit-inner">
                @if (busy()) {
                  <span class="auth-form__spinner" aria-hidden="true"></span>
                  {{ 'onboarding.starting' | translate }}
                } @else {
                  {{ continueLabel() | translate }}
                }
              </span>
            </button>
          }

          <p class="auth-form__register">
            <a class="auth-form__link" routerLink="/onboarding/company">
              {{ 'onboarding.backToCompany' | translate }}
            </a>
          </p>
        </section>
      }
    </app-auth-layout>

    @if (redirecting()) {
      <app-busy-overlay messageKey="onboarding.redirecting" />
    }
  `,
})
export class OnboardingPage {
  private readonly onboardingService = inject(OnboardingService);
  private readonly checkout = inject(CheckoutStore);
  private readonly completion = inject(OnboardingCompletion);
  private readonly globalErrors = inject(GlobalErrorService);
  protected readonly language = inject(LanguageService);
  private readonly session = inject(SessionStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly uiDir = computed(() => (this.language.current() === 'ar' ? 'rtl' : 'ltr'));

  /** From the route's static `data`, so the URL is the only source of the current step. */
  protected readonly step = signal<OnboardingStep>(
    (this.route.snapshot.data['step'] as OnboardingStep) ?? 'company',
  );

  /**
   * `?change=1` — the owner asked to come back and look at the plans again, rather than being
   * dropped here. It suppresses the auto-resume redirect and nothing else; it grants no rights
   * the server would not grant anyway.
   */
  private readonly changingPackage = signal(
    this.route.snapshot.queryParamMap.get('change') === '1',
  );

  private readonly tenant = rxResource({
    stream: () => this.onboardingService.loadTenant(),
  });

  /**
   * The package step needs two answers before it can render: the catalogue, and whether a
   * purchase is already in flight. Reading both together means a resumed journey is detected
   * before the owner can start a second operation, which would only earn a 409.
   */
  private readonly catalogue = rxResource<PackageStepData, OnboardingStep>({
    params: () => this.step(),
    stream: ({ params }) =>
      params === 'package'
        ? forkJoin({
            packages: this.onboardingService.loadPackages(),
            current: this.onboardingService.loadCurrentSubscription(),
          }).pipe(
            map(({ packages, current }) => ({
              packages,
              subscribed: current.hasActiveSubscription,
              pending: current.pendingOperation,
            })),
          )
        : of(NO_PACKAGE_STEP),
    defaultValue: NO_PACKAGE_STEP,
  });

  protected readonly packages = computed(() => valueOr(this.catalogue, NO_PACKAGE_STEP).packages);

  /**
   * A purchase the server already opened. There is no endpoint to cancel one — the API exposes
   * pay, verify and the two retries, and nothing else — so it stands until `expiresAt`.
   */
  protected readonly pendingOperation = computed(
    () => valueOr(this.catalogue, NO_PACKAGE_STEP).pending,
  );

  protected readonly loading = computed(
    () => this.tenant.isLoading() || this.catalogue.isLoading(),
  );
  /** The page skeleton, with the shared first-load / reload timing. */
  protected readonly showSkeleton = skeletonState(() => this.loading());
  /** The error interceptor already raised the banner; this offers the retry. */
  protected readonly loadFailed = computed(
    () => this.tenant.status() === 'error' || this.catalogue.status() === 'error',
  );
  /** A refusal: say so instead of offering a retry that can only be refused again. */
  protected readonly loadDenied = computed(
    () =>
      failureStatus(this.tenant.error()) === 403 || failureStatus(this.catalogue.error()) === 403,
  );

  protected readonly busy = signal(false);
  protected readonly redirecting = signal(false);

  /**
   * Seeded from the loaded tenant but user-writable — `linkedSignal` re-seeds if the tenant
   * reloads while leaving edits in place until then.
   */
  protected readonly companyModel = linkedSignal(() => ({
    arabicCompanyName: valueOr(this.tenant, undefined)?.companyNameAr ?? '',
    englishCompanyName: valueOr(this.tenant, undefined)?.companyNameEn ?? '',
  }));

  /** The package Brooch suggested, shown first. The server lists it only while it can be offered. */
  protected readonly recommendedPackage = computed(
    () => this.packages().find((pkg) => pkg.isRecommended === true) ?? null,
  );

  protected readonly otherPackages = computed(() => {
    const recommended = this.recommendedPackage();
    return this.packages().filter((pkg) => pkg.packageId !== recommended?.packageId);
  });

  /**
   * Defaults to the first selectable package once the catalogue arrives; user choice wins
   * after. A package the server disabled is never pre-selected, and nothing is when Brooch
   * suggested a package: the owner makes that choice themselves.
   */
  protected readonly selectedPackageId = linkedSignal<string | null>(() => {
    // An open purchase wins the default: its package is the only one that can be acted on,
    // so pre-selecting anything else would land the owner on a disabled button.
    const pending = this.pendingOperation()?.targetPackageId;
    if (pending) {
      return pending;
    }
    if (this.recommendedPackage()) {
      return null;
    }
    return this.packages().find((pkg) => pkg.isAvailable)?.packageId ?? null;
  });

  protected readonly selectedPackage = computed(
    () => this.packages().find((pkg) => pkg.packageId === this.selectedPackageId()) ?? null,
  );

  /** True when the chosen package is the one the open purchase was already priced for. */
  private readonly selectionMatchesPending = computed(() => {
    const pending = this.pendingOperation();
    return pending !== null && pending.targetPackageId === this.selectedPackageId();
  });

  /**
   * The catalogue's `requiresPayment` is presentation only — it picks the button's wording,
   * never the flow. `POST /subscriptions` decides whether a card is actually needed.
   *
   * Picking the package an operation is already open for goes straight to that purchase rather
   * than opening a second one; anything else is a normal start, and the server decides whether
   * it is allowed.
   */
  protected readonly continueLabel = computed(() => {
    if (this.selectionMatchesPending()) {
      return 'onboarding.pending.continuePayment';
    }
    return this.selectedPackage()?.requiresPayment
      ? 'onboarding.continueToPayment'
      : 'onboarding.activate';
  });

  protected readonly checkoutHint = computed(() => {
    if (this.pendingOperation() !== null) {
      return 'onboarding.pending.hint';
    }
    const pkg = this.selectedPackage();
    // Nothing is pre-selected when Brooch suggested a package, so the hint asks for a choice first.
    if (!pkg) {
      return 'onboarding.chooseHint';
    }
    return pkg.requiresPayment ? 'onboarding.paidHint' : 'onboarding.freeHint';
  });

  /**
   * `isAvailable` is the whole test. An open purchase is NOT treated as a reason to refuse a
   * different package here: the server publishes selectability per package, and second-guessing
   * it would make this screen stricter than the API — silently blocking a switch the backend
   * may well allow. If it does not, `POST /subscriptions` says so and that answer is handled.
   */
  protected readonly canContinue = computed(
    () =>
      !this.busy() &&
      (this.selectionMatchesPending() || (this.selectedPackage()?.isAvailable ?? false)),
  );

  /** The open purchase's package, named from the catalogue rather than from a stored label. */
  protected readonly pendingPackageName = computed(() => {
    const pending = this.pendingOperation();
    const pkg = this.packages().find((item) => item.packageId === pending?.targetPackageId);
    return pkg ? this.language.pick(pkg.nameAr, pkg.nameEn) : '';
  });

  /** How long the owner stays locked to this purchase, in units they can read. */
  protected readonly pendingExpiry = computed(() =>
    durationLabel(this.pendingOperation()?.expiresAt, Date.now(), 'onboarding.pending.expiresIn'),
  );

  protected readonly companyForm = form(this.companyModel, (schema) => {
    required(schema.arabicCompanyName);
    required(schema.englishCompanyName);
    // A name made only of spaces is as empty as no name.
    validate(schema.arabicCompanyName, ({ value }) => notBlank(value()));
    validate(schema.englishCompanyName, ({ value }) => notBlank(value()));
  });

  /** Messages appear once Continue was pressed, like the sign-in forms. */
  private readonly companySubmitted = signal(false);
  protected readonly arabicInvalid = computed(
    () => this.companySubmitted() && this.companyForm.arabicCompanyName().invalid(),
  );
  protected readonly englishInvalid = computed(
    () => this.companySubmitted() && this.companyForm.englishCompanyName().invalid(),
  );
  private readonly focusFirstInvalid = injectFocusFirstInvalid();

  constructor() {
    // GET /tenant is the authority on whether the package step is already done — it also
    // catches a subscription activated in another tab.
    effect(() => {
      const tenant = valueOr(this.tenant, undefined);
      if (tenant?.onboardingCompleted === true || hasSubscription(tenant?.onboardingState)) {
        this.leaveWizard();
      }
    });

    // Resume, never restart: an operation the server already opened is finished where it left
    // off. Starting a second one only earns 409 SubscriptionOperation.AlreadyPending.
    //
    // The one exception is an owner who deliberately came BACK here from the payment screen.
    // Bouncing them straight out again is a trap: the link would be dead and the only escape
    // would be waiting for the operation to expire. They stay, and the banner explains what is
    // actually possible.
    effect(() => {
      const { subscribed, pending } = valueOr(this.catalogue, NO_PACKAGE_STEP);

      if (subscribed) {
        this.leaveWizard();
        return;
      }
      if (pending === null || this.changingPackage()) {
        return;
      }

      this.checkout.openOperation(pending.operationId, null);
      void this.router.navigate(
        [pending.isPayable ? '/onboarding/payment' : '/onboarding/payment-processing'],
        { queryParams: { operationId: pending.operationId }, replaceUrl: true },
      );
    });
  }

  /**
   * Reset outbound UI if the browser restores this page (bfcache / Back).
   *
   * A bfcache restore runs no route guard at all, so this is the only place that can stop a
   * subscribed owner from seeing the package list again after Back out of CRM.
   */
  protected onPageShow(event: Event): void {
    this.redirecting.set(false);
    this.busy.set(false);

    if (this.session.onboardingCompleted()) {
      this.leaveWizard();
      return;
    }
    // Restored from bfcache: in-memory state is as stale as the frozen DOM — re-read the tenant
    // and let the effect above decide. `focus` events carry no `persisted` flag and are ignored.
    if ((event as PageTransitionEvent).persisted) {
      this.tenant.reload();
    }
  }

  /** "Try again" on the error panel: re-read whatever failed. */
  protected reload(): void {
    if (this.tenant.status() === 'error') {
      this.tenant.reload();
    }
    if (this.catalogue.status() === 'error') {
      this.catalogue.reload();
    }
  }

  protected selectPackage(pkg: AvailablePackageView): void {
    this.selectedPackageId.set(pkg.packageId);
    this.checkout.selectPackage(pkg.packageId);
  }

  protected saveCompany(event: Event): void {
    event.preventDefault();
    this.companySubmitted.set(true);
    this.focusFirstInvalid();
    void submit(this.companyForm, async () => {
      this.busy.set(true);
      try {
        await firstValueFrom(this.onboardingService.saveCompanyProfile(this.companyModel()));
        // The new /onboarding/package instance loads the catalogue itself — nothing to fetch here.
        await this.router.navigate(['/onboarding/package']);
      } catch (error: unknown) {
        // Already on the banner; only a real fault goes on.
        if (!isHandledApiError(error)) {
          throw error;
        }
      } finally {
        this.busy.set(false);
      }
    });
  }

  /**
   * The one decision point of the whole purchase.
   *
   * The request carries a package id and nothing else — no amount, no currency, no free/paid
   * claim — so a tampered client cannot buy a paid package for nothing. What comes back says
   * which of the two paths this is.
   */
  protected async continueCheckout(): Promise<void> {
    const pkg = this.selectedPackage();
    if (!this.canContinue() || this.session.onboardingCompleted()) {
      return;
    }

    // The purchase already exists for this package — go and pay it, do not open a second one.
    if (this.selectionMatchesPending()) {
      this.continuePendingPayment();
      return;
    }

    if (!pkg) {
      return;
    }

    this.busy.set(true);
    try {
      const result = await firstValueFrom(this.onboardingService.startSubscription(pkg.packageId));
      // Remembered first: from here on a real operation exists server-side, and the 3DS return
      // leg needs its id even if this tab is replaced.
      this.checkout.openOperation(result.operationId, result.paymentConfiguration);

      if (!result.requiresPayment) {
        // Free: the backend has already activated and provisioned everything.
        this.redirecting.set(true);
        this.completion.finish(result);
        return;
      }

      if (result.paymentConfiguration === null) {
        // Payment is required but the browser was given no way to tokenize a card. That is a
        // broken response, not a decline — refuse to improvise, and emphatically do not treat
        // it as a completed free activation.
        this.busy.set(false);
        this.globalErrors.show(
          clientError(
            'Checkout.ConfigurationMissing',
            this.language.labelOr(
              'onboarding.payment.configurationMissing',
              'This package needs a payment, but checkout could not be prepared. Nothing has been charged — please try again.',
            ),
          ),
        );
        return;
      }

      await this.router.navigate(['/onboarding/payment'], {
        queryParams: { operationId: result.operationId },
      });
    } catch (error: unknown) {
      // The banner already showed the failure; these two codes additionally mean "you are
      // looking at the wrong screen", so route rather than leave the owner stuck.
      this.busy.set(false);
      const code = (error as BroochError)?.code;
      if (code === 'SubscriptionApplication.TenantAlreadyHasActiveSubscription') {
        this.leaveWizard();
        return;
      }
      if (code === 'SubscriptionOperation.AlreadyPending') {
        // The server refuses a second purchase while one is open. Re-read so the banner shows
        // the operation it means, and stay put — the owner can continue it from there. This is
        // handled on the way out rather than guessed at on the way in.
        this.catalogue.reload();
      }
    }
  }

  /** Straight to the open purchase — always available while one exists, whatever is selected. */
  protected continuePendingPayment(): void {
    const pending = this.pendingOperation();
    if (pending === null) {
      return;
    }
    this.checkout.openOperation(pending.operationId, null);
    void this.router.navigate(['/onboarding/payment'], {
      queryParams: { operationId: pending.operationId },
    });
  }

  private leaveWizard(): void {
    this.session.markOnboardingComplete();
    this.checkout.clear();
    void this.router.navigate(['/applications'], { replaceUrl: true });
  }
}

function notBlank(value: string) {
  return value.length > 0 && value.trim() === '' ? requiredError() : undefined;
}
