import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { SessionStore } from '../../../../core/auth/session.store';
import { PERMISSIONS } from '../../../../constants/app.constants';
import { GlobalErrorService } from '../../../../core/error/global-error.service';
import {
  AvailablePackageView,
  CurrentSubscriptionView,
} from '../../../../models/subscription.model';
import { SubscriptionPurchase } from '../../services/subscription-purchase.service';
import { SubscriptionService } from '../../services/subscription.service';
import { SubscriptionPackagesPage } from './subscription-packages.page';

const GROWTH = {
  packageId: 'pkg-2',
  nameEn: 'Growth',
  nameAr: 'النمو',
  descriptionEn: null,
  descriptionAr: null,
  price: 17010,
  currency: 'SAR',
  durationMonths: 12,
  isFree: false,
  requiresPayment: true,
  isFreeTrial: false,
  includedApplications: ['crm'],
  features: [],
  isAvailable: true,
  disabledReason: null,
  vatAmount: null,
  vatRatePercent: null,
  monthlySubtotal: null,
  discountAmount: null,
} as unknown as AvailablePackageView;

/** A live term as GET /subscriptions/current returns it — only the fields the page reads. */
function term(type: string, allowsAccess = true): CurrentSubscriptionView {
  return {
    subscription: {
      type,
      allowsAccess,
      endsAt: '2027-11-22T10:00:00Z',
      package: { nameEn: 'Growth', nameAr: 'النمو' },
    },
    hasActiveSubscription: allowsAccess,
    pendingOperation: null,
    pendingPayment: null,
  } as unknown as CurrentSubscriptionView;
}

describe('SubscriptionPackagesPage', () => {
  let loadPackages: ReturnType<typeof vi.fn>;
  let start: ReturnType<typeof vi.fn>;
  let loadCurrent: ReturnType<typeof vi.fn>;

  async function render(
    permissions: string[],
    options: { terms?: CurrentSubscriptionView[]; refusal?: string } = {},
  ): Promise<ComponentFixture<SubscriptionPackagesPage>> {
    const terms = [...(options.terms ?? [term('FreeTrial')])];
    loadPackages = vi.fn(() => of([GROWTH]));
    loadCurrent = vi.fn(() => of(terms.length > 1 ? terms.shift()! : terms[0]));
    start = vi.fn(async () => ({
      kind: 'refused',
      code: options.refusal ?? 'SubscriptionOperation.AlreadyPending',
    }));
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideTranslateService({ lang: 'en', fallbackLang: 'en' }),
        { provide: SubscriptionService, useValue: { loadPackages, loadCurrent } },
        { provide: SubscriptionPurchase, useValue: { start } },
        {
          provide: SessionStore,
          useValue: {
            currentTenant: signal({ tenantMembershipId: 'm-1' }),
            hasPermission: (key: string) => permissions.includes(key),
          },
        },
      ],
    });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(SubscriptionPackagesPage);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('does not offer packages to someone who cannot buy one', async () => {
    const fixture = await render([PERMISSIONS.subscriptionsRead]);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'subscription.packages.noAccess',
    );
    expect(loadPackages).not.toHaveBeenCalled();
  });

  it('buys the chosen package, and sends an open purchase back to the subscription', async () => {
    const fixture = await render([PERMISSIONS.subscriptionsManage]);
    const root = fixture.nativeElement as HTMLElement;
    const submit = () => root.querySelector('[data-ui="packages-continue"]') as HTMLButtonElement;
    expect(submit().disabled).toBe(true);

    (root.querySelector('[role="radio"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(submit().textContent).toContain('subscription.packages.toPayment');
    submit().click();
    await fixture.whenStable();
    expect(start).toHaveBeenCalledWith('pkg-2');
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/subscription']);
  });

  it('explains that a running paid package cannot be swapped, instead of offering packages', async () => {
    const fixture = await render([PERMISSIONS.subscriptionsManage], { terms: [term('Paid')] });
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('subscription.packages.lockedTitle');
    expect(root.querySelector('[role="radio"]')).toBeNull();
    expect(root.querySelector('[data-ui="packages-continue"]')).toBeNull();
  });

  it('still offers the packages on a free trial and after a term has ended', async () => {
    for (const current of [term('FreeTrial'), term('Paid', false)]) {
      TestBed.resetTestingModule();
      const fixture = await render([PERMISSIONS.subscriptionsManage], { terms: [current] });
      const root = fixture.nativeElement as HTMLElement;
      expect(root.querySelector('[role="radio"]')).not.toBeNull();
      expect(root.textContent).not.toContain('subscription.packages.lockedTitle');
    }
  });

  it('says a refusal for an active package in plain words and switches to the explanation', async () => {
    const fixture = await render([PERMISSIONS.subscriptionsManage], {
      terms: [term('FreeTrial'), term('Paid')],
      refusal: 'SubscriptionApplication.TenantAlreadyHasActiveSubscription',
    });
    const root = fixture.nativeElement as HTMLElement;
    (root.querySelector('[role="radio"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (root.querySelector('[data-ui="packages-continue"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(TestBed.inject(GlobalErrorService).error()?.message).toBe(
      'subscription.packages.lockedRefused',
    );
    expect(loadCurrent).toHaveBeenCalledTimes(2);
    expect(root.textContent).toContain('subscription.packages.lockedTitle');
    expect(TestBed.inject(Router).navigate).not.toHaveBeenCalled();
  });
});
