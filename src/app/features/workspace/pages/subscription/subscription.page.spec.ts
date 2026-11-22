import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { SessionStore } from '../../../../core/auth/session.store';
import { PERMISSIONS } from '../../../../constants/app.constants';
import {
  CurrentSubscriptionView,
  PendingOperationView,
  SubscriptionRenewalPreviewView,
  SubscriptionView,
} from '../../../../models/subscription.model';
import { ToastService } from '../../../../shared/ui/toast/toast.service';
import { SubscriptionPurchase } from '../../services/subscription-purchase.service';
import { SubscriptionService } from '../../services/subscription.service';
import { SubscriptionPage } from './subscription.page';

function term(overrides: Partial<SubscriptionView> = {}): SubscriptionView {
  return {
    subscriptionId: 'sub-1',
    type: 'Paid',
    status: 'Active',
    effectiveStatus: 'Active',
    allowsAccess: true,
    origin: 'Initial',
    startsAt: '2025-12-10T00:00:00.000Z',
    endsAt: '2026-12-10T00:00:00.000Z',
    trialEndsAt: null,
    graceEndsAt: null,
    activatedAt: '2025-12-10T00:00:00.000Z',
    package: {
      packageId: 'pkg-1',
      nameEn: 'Growth',
      nameAr: 'النمو',
      descriptionEn: null,
      descriptionAr: null,
      price: 17010,
      currency: 'SAR',
      durationMonths: 12,
      isFree: false,
      requiresPayment: true,
      priceExcludingVat: 14791.3,
      vatAmount: 2218.7,
      vatRatePercent: 15,
      isFreeTrial: false,
    },
    includedApplications: ['account', 'crm'],
    features: [{ code: 'Users.MaxCount', nameEn: 'Users', nameAr: 'المستخدمون', limit: 5 }],
    limits: { 'Users.MaxCount': 5 },
    commercialTerms: null,
    ...overrides,
  };
}

function preview(overrides: Partial<SubscriptionRenewalPreviewView> = {}): SubscriptionRenewalPreviewView {
  const current = {
    packageId: 'pkg-1',
    nameEn: 'Growth',
    nameAr: 'النمو',
    durationMonths: 12,
    price: 17010,
    currency: 'SAR',
    applications: ['account', 'crm'],
    limits: { 'Users.MaxCount': 5 },
  };
  return {
    subscriptionId: 'sub-1',
    canRenew: true,
    blockedReason: null,
    renewalOpensAt: '2026-11-10T00:00:00.000Z',
    current,
    renewal: { ...current, price: 20250, limits: { 'Users.MaxCount': 8 } },
    renewalCommercialTerms: {
      packageId: 'pkg-1',
      nameEn: 'Growth',
      nameAr: 'النمو',
      isFreeTrial: false,
      subscriptionType: 'Paid',
      durationMonths: 12,
      currency: 'SAR',
      lines: [],
      monthlyApplicationSubtotal: 1000,
      monthlyQuantitySubtotal: 875,
      monthlySubtotal: 1875,
      basePrice: 22500,
      discountPercent: 10,
      discountAmount: 2250,
      suggestedPrice: 20250,
      finalPriceOverride: null,
      finalPrice: 20250,
      vatRatePercent: 15,
      priceExcludingVat: 17608.7,
      vatAmount: 2641.3,
      applications: ['account', 'crm'],
      quantityLimits: { 'Users.MaxCount': 8 },
      quotedAt: '2026-11-22T10:00:00.000Z',
    },
    addedApplications: [],
    removedApplications: [],
    limitChanges: [
      {
        featureCode: 'Users.MaxCount',
        nameEn: 'Users',
        nameAr: 'المستخدمون',
        currentLimit: 5,
        renewalLimit: 8,
        isAdded: false,
        isRemoved: false,
      },
    ],
    excludedFeatures: [],
    priceChanged: true,
    durationChanged: false,
    ...overrides,
  };
}

function current(overrides: Partial<CurrentSubscriptionView> = {}): CurrentSubscriptionView {
  return {
    subscription: term(),
    hasActiveSubscription: true,
    pendingOperation: null,
    pendingPayment: null,
    ...overrides,
  };
}

interface Setup {
  current?: () => Observable<CurrentSubscriptionView>;
  preview?: () => Observable<SubscriptionRenewalPreviewView>;
  permissions?: string[];
  query?: Record<string, string>;
}

describe('SubscriptionPage', () => {
  let loadCurrent: ReturnType<typeof vi.fn>;
  let loadRenewalPreview: ReturnType<typeof vi.fn>;
  let start: ReturnType<typeof vi.fn>;
  let resume: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.fn>;

  async function render(setup: Setup = {}): Promise<ComponentFixture<SubscriptionPage>> {
    loadCurrent = vi.fn(setup.current ?? (() => of(current())));
    loadRenewalPreview = vi.fn(setup.preview ?? (() => of(preview())));
    start = vi.fn(async () => ({ kind: 'leaving' }));
    resume = vi.fn();
    const permissions = setup.permissions ?? [PERMISSIONS.subscriptionsRead, PERMISSIONS.subscriptionsManage];
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideTranslateService({ lang: 'en', fallbackLang: 'en' }),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(setup.query ?? {}) } },
        },
        { provide: SubscriptionService, useValue: { loadCurrent, loadRenewalPreview } },
        { provide: SubscriptionPurchase, useValue: { start, resume } },
        {
          provide: SessionStore,
          useValue: {
            currentTenant: signal({ tenantMembershipId: 'm-1' }),
            hasPermission: (key: string) => permissions.includes(key),
          },
        },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true) as never;
    const fixture = TestBed.createComponent(SubscriptionPage);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  /** Page text with Intl's non-breaking spaces made plain. */
  const text = (fixture: ComponentFixture<SubscriptionPage>) =>
    ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\u00a0/g, ' ');
  const button = (fixture: ComponentFixture<SubscriptionPage>, label: string) =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find((item) =>
      item.textContent?.includes(label),
    ) as HTMLButtonElement | undefined;

  it('shows the current package, what changes on renewal and how its price is built', async () => {
    const fixture = await render();
    const page = text(fixture);
    expect(page).toContain('Growth');
    expect(page).toContain('SAR 17,010.00');
    expect(page).toContain('Users 5');
    expect(page).toContain('subscription.badge.open');
    expect(page).toContain('subscription.change.price');
    expect(page).toContain('Users');
    expect(page).toContain('SAR 22,500.00');
    expect(page).toContain('SAR 2,641.30');
  });

  it('confirms before renewing, renews the same package and re-reads after a stale refusal', async () => {
    const fixture = await render();
    button(fixture, 'subscription.renewFor')?.click();
    fixture.detectChanges();
    const dialog = (fixture.nativeElement as HTMLElement).querySelector('[role="dialog"]');
    expect(dialog?.textContent).toContain('subscription.confirm.paidBody');

    start.mockResolvedValueOnce({ kind: 'refused', code: 'Subscription.Renewal.NotYetAllowed' });
    button(fixture, 'subscription.confirm.action')?.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(start).toHaveBeenCalledWith('pkg-1');
    expect(loadCurrent).toHaveBeenCalledTimes(2);
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="dialog"]')).toBeNull();
  });

  it('shows when renewal opens and keeps the button off until then', async () => {
    const fixture = await render({
      preview: () => of(preview({ canRenew: false, blockedReason: 'renewalNotYetAllowed' })),
    });
    expect(text(fixture)).toContain('subscription.badge.soon');
    expect(button(fixture, 'subscription.renewFrom')?.disabled).toBe(true);
  });

  it('lets a reader see the renewal but not start it', async () => {
    const fixture = await render({ permissions: [PERMISSIONS.subscriptionsRead] });
    expect(button(fixture, 'subscription.renewFor')).toBeUndefined();
    expect(text(fixture)).toContain('subscription.askOwner');
  });

  it('continues an open purchase instead of starting another', async () => {
    const pending = { operationId: 'op-7', isPayable: true, targetPackageId: 'pkg-1' } as PendingOperationView;
    const fixture = await render({ current: () => of(current({ pendingOperation: pending })) });
    expect(text(fixture)).toContain('subscription.pendingText');
    button(fixture, 'subscription.continuePayment')?.click();
    expect(resume).toHaveBeenCalledWith(pending);
    expect(start).not.toHaveBeenCalled();
  });

  it('points a free trial to the package choice, and says a permanent free term has no renewal', async () => {
    const trial = await render({
      current: () => of(current({ subscription: term({ type: 'FreeTrial' }) })),
      preview: () => of(preview({ canRenew: false, blockedReason: 'notRenewable', renewal: null })),
    });
    expect(text(trial)).toContain('subscription.trialText');
    button(trial, 'subscription.choosePackage')?.click();
    expect(navigate).toHaveBeenCalledWith(['/subscription/packages']);
    TestBed.resetTestingModule();

    const permanent = await render({
      current: () =>
        of(current({ subscription: term({ type: 'Free', package: { ...term().package, durationMonths: null } }) })),
      preview: () => of(preview({ canRenew: false, blockedReason: 'notRenewable', renewal: null })),
    });
    expect(text(permanent)).toContain('subscription.permanentText');
    expect(text(permanent)).toContain('subscription.noEnd');
  });

  it('says a package no longer offered cannot be renewed', async () => {
    const fixture = await render({
      preview: () => of(preview({ canRenew: false, blockedReason: 'packageInactive', renewal: null })),
    });
    expect(text(fixture)).toContain('subscription.inactiveText');
    expect(button(fixture, 'subscription.renewFor')).toBeUndefined();
  });

  it('keeps the current package when the renewal cannot be read, and tries it again', async () => {
    let reads = 0;
    const fixture = await render({
      preview: () => (++reads === 1 ? throwError(() => ({ status: 500 })) : of(preview())),
    });
    expect(text(fixture)).toContain('Growth');
    expect(text(fixture)).toContain('subscription.renewalFailed');
    button(fixture, 'common.retry')?.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text(fixture)).toContain('subscription.badge.open');
  });

  it('says so when the subscription is refused, without a retry', async () => {
    const fixture = await render({ current: () => throwError(() => ({ status: 403 })) });
    expect(text(fixture)).toContain('subscription.noAccess');
    expect(button(fixture, 'common.retry')).toBeUndefined();
  });

  it('offers a retry when the subscription fails to load', async () => {
    const fixture = await render({ current: () => throwError(() => ({ status: 500 })) });
    expect(text(fixture)).toContain('subscription.loadFailed');
    expect(button(fixture, 'common.retry')).toBeDefined();
  });

  it('offers a package to a company with no subscription', async () => {
    const fixture = await render({ current: () => of(current({ subscription: null })) });
    expect(text(fixture)).toContain('subscription.noneTitle');
    expect(loadRenewalPreview).not.toHaveBeenCalled();
  });

  it('says the subscription was updated after a free purchase, once', async () => {
    const fixture = await render({ query: { updated: '1' } });
    expect(TestBed.inject(ToastService).toasts().map((toast) => toast.titleKey)).toEqual([
      'subscription.updated.title',
    ]);
    expect(navigate).toHaveBeenCalledWith([], { queryParams: {}, replaceUrl: true });
    expect(fixture).toBeTruthy();
  });
});
