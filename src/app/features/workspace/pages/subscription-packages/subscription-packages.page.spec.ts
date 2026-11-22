import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { SessionStore } from '../../../../core/auth/session.store';
import { PERMISSIONS } from '../../../../constants/app.constants';
import { AvailablePackageView } from '../../../../models/subscription.model';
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
  isAvailable: true,
  disabledReason: null,
  vatAmount: null,
  vatRatePercent: null,
  monthlySubtotal: null,
  discountAmount: null,
} as unknown as AvailablePackageView;

describe('SubscriptionPackagesPage', () => {
  let loadPackages: ReturnType<typeof vi.fn>;
  let start: ReturnType<typeof vi.fn>;

  async function render(permissions: string[]): Promise<ComponentFixture<SubscriptionPackagesPage>> {
    loadPackages = vi.fn(() => of([GROWTH]));
    start = vi.fn(async () => ({ kind: 'refused', code: 'SubscriptionOperation.AlreadyPending' }));
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideTranslateService({ lang: 'en', fallbackLang: 'en' }),
        { provide: SubscriptionService, useValue: { loadPackages } },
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
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('subscription.packages.noAccess');
    expect(loadPackages).not.toHaveBeenCalled();
  });

  it('buys the chosen package, and sends an open purchase back to the subscription', async () => {
    const fixture = await render([PERMISSIONS.subscriptionsManage]);
    const root = fixture.nativeElement as HTMLElement;
    const submit = () =>
      Array.from(root.querySelectorAll('button')).find((item) =>
        item.textContent?.includes('subscription.packages.'),
      ) as HTMLButtonElement;
    expect(submit().disabled).toBe(true);

    (root.querySelector('[role="radio"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(submit().textContent).toContain('subscription.packages.toPayment');
    submit().click();
    await fixture.whenStable();
    expect(start).toHaveBeenCalledWith('pkg-2');
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/subscription']);
  });
});
