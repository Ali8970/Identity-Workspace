import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { SessionStore } from '../../../../core/auth/session.store';
import { MARKETPLACE_API } from '../../data/marketplace-api';
import { MOCK_LATENCY_MS, MockMarketplaceApi } from '../../data/mock-marketplace-api';
import { MarketplaceStore } from '../../services/marketplace.store';
import { ListingDetailsPage } from './listing-details.page';

/**
 * Buying is owner-only (product decision): everyone can read a listing, only the company owner
 * gets the button. Translations are not loaded, so the page shows its keys — which is what the
 * assertions read.
 */
function sessionDouble(isOwner: boolean) {
  const tenant = { tenantMembershipId: 'membership-1', tenantId: 'tenant-1', isOwner };
  return {
    current: signal({ user: { nameEn: 'Owner', nameAr: 'المالك' }, currentTenant: tenant }),
    currentTenant: signal(tenant),
    hasPermission: () => true,
  };
}

async function render(slug: string, isOwner: boolean) {
  const paramMap = convertToParamMap({ slug });
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideRouter([]),
      provideTranslateService({ lang: 'en', fallbackLang: 'en' }),
      { provide: SessionStore, useValue: sessionDouble(isOwner) },
      { provide: ActivatedRoute, useValue: { paramMap: of(paramMap), snapshot: { paramMap } } },
      { provide: MOCK_LATENCY_MS, useValue: 0 },
      MockMarketplaceApi,
      { provide: MARKETPLACE_API, useExisting: MockMarketplaceApi },
      MarketplaceStore,
    ],
  });
  const fixture = TestBed.createComponent(ListingDetailsPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const action = (element: HTMLElement) =>
  element.querySelector('[data-ui="marketplace-primary-action"]');

describe('ListingDetailsPage', () => {
  it('shows the listing and offers the owner a free trial', async () => {
    const element = await render('ai-property-assistant', true);

    expect(element.querySelector('h1')?.textContent).toContain('AI Property Assistant');
    const button = action(element)?.querySelector('button');
    expect(button?.textContent).toContain('marketplace.action.startTrial');
  });

  it('gives a member no buy button, only "ask the owner"', async () => {
    const element = await render('ai-property-assistant', false);

    expect(action(element)?.querySelector('button')).toBeNull();
    expect(action(element)?.textContent).toContain('marketplace.action.askOwner');
  });

  it('offers a quote request for a service', async () => {
    const element = await render('property-valuation', true);

    expect(action(element)?.textContent).toContain('marketplace.action.requestQuote');
  });

  it('sends the owner to Installed for something already subscribed', async () => {
    const element = await render('ejar-contract-sync', true);

    expect(action(element)?.querySelector('a')?.getAttribute('href')).toBe(
      '/marketplace/installed',
    );
  });

  it('shows not-found for an unknown listing', async () => {
    const element = await render('no-such-thing', true);

    expect(action(element)).toBeNull();
    expect(element.textContent).toContain('marketplace.details.notFoundTitle');
  });

  it('keeps a suspended listing readable but not purchasable', async () => {
    const element = await render('legacy-sms-gateway', true);

    expect(action(element)?.querySelector('button')).toBeNull();
    expect(action(element)?.textContent).toContain('marketplace.action.unavailable');
  });
});
