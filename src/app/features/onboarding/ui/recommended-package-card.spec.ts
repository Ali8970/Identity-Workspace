import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { AvailablePackageView } from '../../../models/subscription.model';
import { RecommendedPackageCard } from './recommended-package-card';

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
    features: [
      { code: 'Users.MaxCount', nameAr: 'المستخدمون', nameEn: 'Users', limit: 10 },
      { code: 'Crm.Access', nameAr: 'إدارة العملاء', nameEn: 'CRM', limit: null },
    ],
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
    isRecommended: true,
    isPrivate: false,
    ...overrides,
  };
}

/** Keys render raw (no catalogue is loaded), which shows which message each package gets. */
describe('RecommendedPackageCard', () => {
  function render(value: AvailablePackageView, selected = false) {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideTranslateService({ lang: 'en', fallbackLang: 'en' }),
      ],
    });
    const fixture = TestBed.createComponent(RecommendedPackageCard);
    fixture.componentRef.setInput('package', value);
    fixture.componentRef.setInput('selected', selected);
    fixture.detectChanges();
    const chosen: string[] = [];
    fixture.componentInstance.chosen.subscribe((item) => chosen.push(item.packageId));
    return { root: fixture.nativeElement as HTMLElement, chosen };
  }

  it('marks a public suggestion as recommended, with the package card and its limits', () => {
    const { root, chosen } = render(pkg());
    const section = root.querySelector('[data-recommended-package]') as HTMLElement;
    expect(section.classList).not.toContain('auth-package-recommended--exclusive');
    expect(section.textContent).toContain('onboarding.package.recommended.label');
    expect(section.textContent).toContain('onboarding.package.recommended.message');
    const limits = Array.from(root.querySelectorAll('dl div')).map((row) => [
      row.querySelector('dt')?.textContent?.trim(),
      row.querySelector('dd')?.textContent?.trim(),
    ]);
    expect(limits).toEqual([['Users', '10']]);
    (root.querySelector('app-package-card button') as HTMLButtonElement).click();
    expect(chosen).toEqual(['pkg-1']);
  });

  it('reads a private suggestion as prepared for this company', () => {
    const { root } = render(pkg({ isPrivate: true }));
    const section = root.querySelector('[data-recommended-package]') as HTMLElement;
    expect(section.classList).toContain('auth-package-recommended--exclusive');
    expect(section.textContent).toContain('onboarding.package.recommended.exclusiveLabel');
  });

  it('shows the selection on the inner card, and no limits list when the package sets none', () => {
    const { root } = render(pkg({ features: [] }), true);
    const frame = root.querySelector('[data-recommended-package]') as HTMLElement;
    expect(frame.classList).toContain('auth-package-recommended--selected');
    // One frame: the package card inside draws no border or ring of its own.
    expect(root.querySelector('app-package-card button')?.classList).toContain(
      'auth-package-card--embedded',
    );
    expect(root.querySelector('app-package-card button')?.getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(root.querySelector('dl')).toBeNull();
  });
});
