import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { MOCK_LATENCY_MS, MockMarketplaceApi, parseScenario } from './mock-marketplace-api';
import { MOCK_LISTINGS } from './mock/listings.mock';

describe('demo dataset', () => {
  it('labels every listing demo and every partner as fictional', () => {
    expect(MOCK_LISTINGS.length).toBeGreaterThanOrEqual(14);
    for (const listing of MOCK_LISTINGS) {
      expect(listing.isDemo).toBe(true);
      if (!listing.provider.isBrooch) {
        expect(listing.provider.name.en).toMatch(/\(demo\)$/);
        expect(listing.provider.name.ar).toMatch(/\(تجريبي\)$/);
      }
    }
  });

  it('has unique ids and slugs, and related slugs that exist', () => {
    const ids = new Set(MOCK_LISTINGS.map((listing) => listing.id));
    const slugs = new Set(MOCK_LISTINGS.map((listing) => listing.slug));
    expect(ids.size).toBe(MOCK_LISTINGS.length);
    expect(slugs.size).toBe(MOCK_LISTINGS.length);
    for (const listing of MOCK_LISTINGS) {
      for (const related of listing.relatedSlugs) {
        expect(slugs.has(related)).toBe(true);
      }
    }
  });

  it('gives every priced listing plans, and its lowest monthly price as "from"', () => {
    for (const listing of MOCK_LISTINGS.filter((l) => l.status === 'published')) {
      if (listing.priceModel === 'paid' || listing.priceModel === 'trial') {
        expect(listing.plans.length).toBeGreaterThan(0);
        const lowest = Math.min(...listing.plans.map((plan) => plan.monthlyPrice ?? Infinity));
        expect(listing.fromMonthlyPrice).toBe(lowest);
      } else {
        expect(listing.fromMonthlyPrice).toBeNull();
      }
    }
  });
});

describe('MockMarketplaceApi', () => {
  let api: MockMarketplaceApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [MockMarketplaceApi, { provide: MOCK_LATENCY_MS, useValue: 0 }],
    });
    api = TestBed.inject(MockMarketplaceApi);
  });

  const installations = () => firstValueFrom(api.installations());

  it('adds a subscription that the installed list then shows', async () => {
    const result = await firstValueFrom(
      api.subscribe({ listingId: 'lst-reports', planId: 'reports-monthly', period: 'annual' }),
    );
    expect(result.outcome).toBe('success');
    expect(result.installation?.status).toBe('active');
    expect(result.installation?.period).toBe('annual');
    expect((await installations()).some((item) => item.listingId === 'lst-reports')).toBe(true);
  });

  it('starts a trial for a plan with trial days, and asks a partner app to be connected', async () => {
    const result = await firstValueFrom(
      api.subscribe({ listingId: 'lst-daily-rental', planId: 'rental-starter', period: 'monthly' }),
    );
    expect(result.installation?.status).toBe('trial');
    expect(result.installation?.connection).toBe('notConnected');
  });

  it('fails a payment without creating anything in the fail-payment scenario', async () => {
    api.applyScenario('fail-payment');
    const before = await installations();
    const result = await firstValueFrom(
      api.subscribe({ listingId: 'lst-reports', planId: 'reports-monthly', period: 'monthly' }),
    );
    expect(result).toEqual({ outcome: 'failed', installation: null });
    expect(await installations()).toEqual(before);
  });

  it('holds a payment as pending, then confirms it on check', async () => {
    api.applyScenario('pending');
    const result = await firstValueFrom(
      api.subscribe({ listingId: 'lst-seats', planId: 'seats-10', period: 'monthly' }),
    );
    expect(result.outcome).toBe('pending');
    const checked = await firstValueFrom(api.checkPayment(result.installation!.id));
    expect(checked.outcome).toBe('success');
    expect(checked.installation?.status).toBe('active');
  });

  it('cancels at period end and resumes', async () => {
    const cancelled = await firstValueFrom(api.cancel('ins-esign'));
    expect(cancelled.cancelAtPeriodEnd).toBe(true);
    const resumed = await firstValueFrom(api.resume('ins-esign'));
    expect(resumed.cancelAtPeriodEnd).toBe(false);
  });

  it('connects, leaves a denial unconnected, and disconnects without touching the subscription', async () => {
    expect(await firstValueFrom(api.connect('lst-payments', false))).toBeNull();
    const connected = await firstValueFrom(api.connect('lst-payments', true));
    expect(connected?.connection).toBe('connected');

    const disconnected = await firstValueFrom(api.disconnect('ins-esign'));
    expect(disconnected.connection).toBe('disconnected');
    expect(disconnected.status).toBe('trial');
  });

  it('returns a connection needing attention in the integration-error scenario', async () => {
    api.applyScenario('integration-error');
    expect((await firstValueFrom(api.connect('lst-payments', true)))?.connection).toBe(
      'needsAttention',
    );
  });

  it('seeds an expired subscription once in the expired scenario', async () => {
    api.applyScenario('expired');
    api.applyScenario('expired');
    const reports = (await installations()).filter((item) => item.listingId === 'lst-reports');
    expect(reports).toHaveLength(1);
    expect(reports[0].status).toBe('expired');
  });

  it('records a quote request as sent', async () => {
    const created = await firstValueFrom(
      api.requestQuote({
        listingId: 'lst-valuation',
        cityId: 'city-jeddah',
        city: { ar: 'جدة', en: 'Jeddah' },
        preferredDate: '2027-01-10',
        notes: '',
        contactName: 'Owner',
        contactEmail: 'owner@example.com',
      }),
    );
    expect(created.status).toBe('sent');
    expect((await firstValueFrom(api.serviceRequests()))[0].id).toBe(created.id);
  });

  it('parses only known scenarios', () => {
    expect(parseScenario('pending')).toBe('pending');
    expect(parseScenario('bogus')).toBeNull();
    expect(parseScenario(null)).toBeNull();
  });
});
