import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { AvailablePackageView } from '../../../models/subscription.model';
import { PackageCard } from './package-card';

function pkg(overrides: Partial<AvailablePackageView> = {}): AvailablePackageView {
  return {
    packageId: 'pkg-1',
    code: 'growth',
    nameAr: 'النمو',
    nameEn: 'Growth',
    descriptionAr: null,
    descriptionEn: null,
    price: 17010,
    currency: 'SAR',
    durationMonths: 12,
    isFree: false,
    requiresPayment: true,
    isTrialAvailable: false,
    trialPeriodDays: null,
    displayOrder: 1,
    includedApplications: ['crm'],
    features: [],
    limits: {},
    isAvailable: true,
    disabledReason: null,
    isFreeTrial: false,
    priceExcludingVat: 14791.3,
    vatAmount: 2218.7,
    vatRatePercent: 15,
    monthlySubtotal: 1575,
    basePrice: 18900,
    discountAmount: 1890,
    ...overrides,
  };
}

/** Keys render raw (no catalogue is loaded), which shows which line each package gets. */
describe('PackageCard', () => {
  function render(value: AvailablePackageView): string {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideTranslateService({ lang: 'en', fallbackLang: 'en' }),
      ],
    });
    const fixture = TestBed.createComponent(PackageCard);
    fixture.componentRef.setInput('package', value);
    fixture.detectChanges();
    return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\u00a0/g, ' ');
  }

  it('prices a paid package for its whole term, with the VAT inside and the discount', () => {
    const text = render(pkg());
    expect(text).toContain('SAR 17,010.00');
    expect(text).toContain('onboarding.package.paidTerms');
    expect(text).toContain('onboarding.package.vatAndMonthly');
    expect(text).toContain('onboarding.package.saveBadge');
  });

  it('marks a free trial as the company’s one trial, with no VAT line', () => {
    const text = render(
      pkg({
        isFree: true,
        isFreeTrial: true,
        requiresPayment: false,
        price: 0,
        vatAmount: 0,
        discountAmount: 0,
      }),
    );
    expect(text).toContain('onboarding.package.free');
    expect(text).toContain('onboarding.package.trialTerms');
    expect(text).toContain('onboarding.package.freeTrialBadge');
    expect(text).not.toContain('onboarding.package.vat');
  });

  it('gives a free package its term only', () => {
    const text = render(
      pkg({ isFree: true, requiresPayment: false, price: 0, discountAmount: null }),
    );
    expect(text).toContain('onboarding.package.freeTerms');
    expect(text).not.toContain('onboarding.package.saveBadge');
  });
});
