import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { AvailablePackageView } from '../../../../models/subscription.model';
import { SubscriptionPackagePlan } from './subscription-package-plan';

function pkg(overrides: Partial<AvailablePackageView> = {}): AvailablePackageView {
  return {
    packageId: 'pkg-1',
    code: 'growth',
    nameAr: 'النمو',
    nameEn: 'Growth',
    descriptionAr: null,
    descriptionEn: 'For teams that need CRM',
    price: 17010,
    currency: 'SAR',
    durationMonths: 12,
    isFree: false,
    requiresPayment: true,
    isTrialAvailable: false,
    trialPeriodDays: null,
    displayOrder: 1,
    includedApplications: ['crm'],
    features: [{ code: 'members', nameAr: 'الأعضاء', nameEn: 'Members', limit: 25 }],
    limits: { members: 25 },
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
describe('SubscriptionPackagePlan', () => {
  function render(value: AvailablePackageView, selected = false): HTMLElement {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideTranslateService({ lang: 'en', fallbackLang: 'en' }),
      ],
    });
    const fixture = TestBed.createComponent(SubscriptionPackagePlan);
    fixture.componentRef.setInput('package', value);
    fixture.componentRef.setInput('selected', selected);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('prices a paid package for its whole term, with VAT, the discount and what is included', () => {
    const root = render(pkg());
    const text = (root.textContent ?? '').replace(/\u00a0/g, ' ');
    const radio = root.querySelector('[role="radio"]');
    expect(text).toContain('SAR 17,010.00');
    expect(text).toContain('Growth');
    expect(text).toContain('For teams that need CRM');
    expect(text).toContain('onboarding.package.paidTerms');
    expect(text).toContain('onboarding.package.vatIncluded');
    expect(text).toContain('onboarding.package.saveBadge');
    expect(text).toContain('Members');
    expect(text).toContain('25');
    expect(text).toContain('crm');
    expect(text).toContain('subscription.packages.select');
    expect(radio?.getAttribute('aria-checked')).toBe('false');
    expect(radio?.hasAttribute('disabled')).toBe(false);
  });

  it('marks the chosen package, and a free trial has no VAT line', () => {
    const root = render(
      pkg({
        isFree: true,
        isFreeTrial: true,
        requiresPayment: false,
        price: 0,
        vatAmount: 0,
        discountAmount: 0,
        isRecommended: true,
      }),
      true,
    );
    const text = root.textContent ?? '';
    const radio = root.querySelector('[role="radio"]');
    expect(text).toContain('onboarding.package.free');
    expect(text).toContain('onboarding.package.trialTerms');
    expect(text).toContain('onboarding.package.freeTrialBadge');
    expect(text).toContain('onboarding.package.recommended.label');
    expect(text).toContain('subscription.packages.selected');
    expect(text).not.toContain('onboarding.package.vat');
    expect(radio?.getAttribute('aria-checked')).toBe('true');
    expect(radio?.getAttribute('data-frame')).toBe('selected');
  });

  it('keeps an unavailable package visible and unselectable, and names the current one', () => {
    const root = render(
      pkg({ isAvailable: false, disabledReason: 'alreadyCurrent', isRecommended: true }),
    );
    const text = root.textContent ?? '';
    const radio = root.querySelector('[role="radio"]') as HTMLButtonElement;
    expect(radio.disabled).toBe(true);
    expect(radio.getAttribute('data-frame')).toBe('current');
    expect(text).toContain('subscription.packages.currentBadge');
    expect(text).toContain('onboarding.package.disabled.default');
  });
});
