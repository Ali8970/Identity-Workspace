import { describe, expect, it } from 'vitest';
import { MOCK_LISTINGS } from '../data/mock/listings.mock';
import { EMPTY_QUERY, Installation, Listing, ListingQuery } from './marketplace.model';
import {
  annualSavingPercent,
  categoriesIn,
  defaultPlanId,
  filterListings,
  hasActiveFilters,
  installationPill,
  normalizeSearch,
  paramsFromQuery,
  primaryAction,
  queryFromParams,
  requestPill,
  sortListings,
  toggle,
} from './marketplace-state';

const bySlug = (slug: string): Listing => {
  const listing = MOCK_LISTINGS.find((item) => item.slug === slug);
  if (!listing) {
    throw new Error(slug);
  }
  return listing;
};

const query = (patch: Partial<ListingQuery>): ListingQuery => ({ ...EMPTY_QUERY, ...patch });
const slugs = (listings: readonly Listing[]) => listings.map((listing) => listing.slug);

function installation(patch: Partial<Installation> = {}): Installation {
  return {
    id: 'ins-1',
    listingId: 'lst-x',
    planId: 'plan',
    period: 'monthly',
    status: 'active',
    cancelAtPeriodEnd: false,
    periodEnd: '2027-01-01',
    connection: null,
    included: false,
    ...patch,
  };
}

describe('normalizeSearch', () => {
  it('folds case, diacritics, tatweel and letter variants', () => {
    expect(normalizeSearch('WhatsApp')).toBe('whatsapp');
    expect(normalizeSearch('واتـسـاب')).toBe('واتساب');
    expect(normalizeSearch('إدارة')).toBe(normalizeSearch('اداره'));
    expect(normalizeSearch('مُسْتَشْفَى')).toBe('مستشفي');
    expect(normalizeSearch('  a   b ')).toBe('a b');
  });
});

describe('filterListings', () => {
  it('never returns a suspended listing', () => {
    expect(slugs(filterListings(MOCK_LISTINGS, EMPTY_QUERY))).not.toContain('legacy-sms-gateway');
  });

  it('filters by type', () => {
    const services = filterListings(MOCK_LISTINGS, query({ type: 'service' }));
    expect(services.length).toBeGreaterThan(0);
    expect(services.every((listing) => listing.type === 'service')).toBe(true);
  });

  it('ORs inside a group and ANDs across groups', () => {
    const either = filterListings(MOCK_LISTINGS, query({ categories: ['accounting', 'payments'] }));
    expect(slugs(either).sort()).toEqual(['accounting-e-invoicing', 'payment-gateway']);

    const both = filterListings(
      MOCK_LISTINGS,
      query({ categories: ['accounting', 'payments'], worksWith: ['sos'] }),
    );
    expect(slugs(both)).toEqual(['accounting-e-invoicing']);
  });

  it('keeps trial listings under "Paid", but never calls a quote free', () => {
    const paid = filterListings(MOCK_LISTINGS, query({ prices: ['paid'] }));
    expect(slugs(paid)).toContain('ai-property-assistant');
    expect(
      paid.every((listing) => listing.priceModel === 'paid' || listing.priceModel === 'trial'),
    ).toBe(true);

    const free = filterListings(MOCK_LISTINGS, query({ prices: ['free'] }));
    expect(free.some((listing) => listing.priceModel === 'quote')).toBe(false);
  });

  it('matches works-with on any selected product', () => {
    const result = filterListings(MOCK_LISTINGS, query({ worksWith: ['ios'] }));
    expect(result.every((listing) => listing.worksWith.includes('ios'))).toBe(true);
    expect(slugs(result)).toContain('property-valuation');
  });

  it('searches Arabic and English names, taglines and providers', () => {
    expect(slugs(filterListings(MOCK_LISTINGS, query({ q: 'whatsapp' })))).toEqual([
      'whatsapp-messaging',
    ]);
    expect(slugs(filterListings(MOCK_LISTINGS, query({ q: 'واتساب' })))).toEqual([
      'whatsapp-messaging',
    ]);
    expect(slugs(filterListings(MOCK_LISTINGS, query({ q: 'Lens Estate' })))).toEqual([
      'property-photography',
    ]);
    expect(filterListings(MOCK_LISTINGS, query({ q: 'zzzz' }))).toEqual([]);
  });
});

describe('sortListings', () => {
  const published = filterListings(MOCK_LISTINGS, EMPTY_QUERY);

  it('sorts by popularity, newest and name', () => {
    const popular = sortListings(published, 'popular', 'en');
    expect(popular[0].slug).toBe('ai-property-assistant');
    for (let i = 1; i < popular.length; i += 1) {
      expect(popular[i - 1].popularity).toBeGreaterThanOrEqual(popular[i].popularity);
    }

    const newest = sortListings(published, 'newest', 'en');
    expect(newest[0].slug).toBe('marketing-automation');

    const names = sortListings(published, 'name', 'en').map((listing) => listing.name.en);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en')));
  });

  it('does not mutate its input', () => {
    const before = slugs(published);
    sortListings(published, 'name', 'ar');
    expect(slugs(published)).toEqual(before);
  });
});

describe('URL state', () => {
  it('round-trips a full query', () => {
    const full = query({
      q: 'sign',
      type: 'integration',
      categories: ['documents', 'payments'],
      prices: ['trial'],
      worksWith: ['mos'],
      sort: 'newest',
    });
    const params = paramsFromQuery(full);
    expect(queryFromParams(params)).toEqual(full);
  });

  it('leaves defaults out and drops unknown values', () => {
    expect(paramsFromQuery(EMPTY_QUERY)).toEqual({
      q: null,
      type: null,
      category: null,
      price: null,
      works: null,
      sort: null,
    });
    expect(
      queryFromParams({
        type: 'nope',
        category: 'ai,bogus',
        price: 'cheap',
        works: 'xyz',
        sort: 'odd',
      }),
    ).toEqual(query({ categories: ['ai'] }));
  });

  it('knows when anything is filtered', () => {
    expect(hasActiveFilters(EMPTY_QUERY)).toBe(false);
    expect(hasActiveFilters(query({ sort: 'name' }))).toBe(false);
    expect(hasActiveFilters(query({ q: ' x ' }))).toBe(true);
    expect(hasActiveFilters(query({ worksWith: ['los'] }))).toBe(true);
  });

  it('toggles a value in a list', () => {
    expect(toggle(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggle(['a', 'b'], 'a')).toEqual(['b']);
  });
});

describe('primaryAction', () => {
  const paid = bySlug('advanced-reports');
  const trial = bySlug('ai-property-assistant');
  const freeIntegration = bySlug('payment-gateway');
  const service = bySlug('property-valuation');
  const suspended = bySlug('legacy-sms-gateway');

  it('never offers a member an action', () => {
    for (const listing of [paid, trial, freeIntegration, service]) {
      expect(primaryAction(listing, null, false)).toBe('askOwner');
      expect(primaryAction(listing, installation(), false)).toBe('askOwner');
    }
  });

  it('offers the owner the first step that fits the listing', () => {
    expect(primaryAction(paid, null, true)).toBe('subscribe');
    expect(primaryAction(trial, null, true)).toBe('startTrial');
    expect(primaryAction(freeIntegration, null, true)).toBe('connect');
    expect(primaryAction(service, null, true)).toBe('requestQuote');
  });

  it('follows the installation state', () => {
    expect(primaryAction(paid, installation(), true)).toBe('manage');
    expect(primaryAction(paid, installation({ status: 'pendingPayment' }), true)).toBe(
      'checkPayment',
    );
    expect(primaryAction(paid, installation({ cancelAtPeriodEnd: true }), true)).toBe('resume');
    expect(primaryAction(paid, installation({ connection: 'notConnected' }), true)).toBe('connect');
    expect(primaryAction(paid, installation({ connection: 'needsAttention' }), true)).toBe(
      'reconnect',
    );
    expect(primaryAction(paid, installation({ connection: 'disconnected' }), true)).toBe(
      'reconnect',
    );
    expect(primaryAction(paid, installation({ status: 'expired' }), true)).toBe('subscribe');
  });

  it('marks a suspended listing unavailable unless the company already has it', () => {
    expect(primaryAction(suspended, null, true)).toBe('unavailable');
    expect(primaryAction(suspended, null, false)).toBe('unavailable');
    expect(primaryAction(suspended, installation(), true)).toBe('manage');
    expect(primaryAction(suspended, installation({ status: 'expired' }), true)).toBe('unavailable');
  });
});

describe('status pills', () => {
  it('shows the most urgent state, always with a label', () => {
    expect(installationPill(installation({ status: 'expired', cancelAtPeriodEnd: true })).key).toBe(
      'marketplace.status.expired',
    );
    expect(installationPill(installation({ status: 'pendingPayment' })).tone).toBe('warning');
    expect(installationPill(installation({ status: 'grace' })).date).toBe('2027-01-01');
    expect(installationPill(installation({ cancelAtPeriodEnd: true })).key).toBe(
      'marketplace.status.cancels',
    );
    expect(
      installationPill(installation({ status: 'trial', connection: 'needsAttention' })).key,
    ).toBe('marketplace.status.needsAttention');
    expect(installationPill(installation({ status: 'trial' })).tone).toBe('info');
    expect(installationPill(installation({ connection: 'disconnected' })).tone).toBe('neutral');
    expect(installationPill(installation({ connection: 'notConnected' })).key).toBe(
      'marketplace.status.notConnected',
    );
    expect(installationPill(installation({ connection: 'connected' })).tone).toBe('success');
    expect(installationPill(installation()).key).toBe('marketplace.status.active');
  });

  it('maps every request status', () => {
    expect(requestPill('quoted')).toEqual({
      key: 'marketplace.requestStatus.quoted',
      tone: 'success',
      date: null,
    });
    expect(requestPill('declined').tone).toBe('danger');
    expect(requestPill('sent').tone).toBe('info');
  });
});

describe('pricing helpers', () => {
  it('works out the annual saving, or none', () => {
    expect(annualSavingPercent(100, 1000)).toBe(17);
    expect(annualSavingPercent(100, 1200)).toBe(0);
    expect(annualSavingPercent(100, 1300)).toBe(0);
    expect(annualSavingPercent(null, 1000)).toBe(0);
    expect(annualSavingPercent(0, 1000)).toBe(0);
  });

  it('preselects the recommended plan, else the first, else none', () => {
    expect(defaultPlanId(bySlug('ai-property-assistant'))).toBe('ai-standard');
    expect(defaultPlanId({ ...bySlug('ai-property-assistant'), plans: [] })).toBeNull();
    const plans = bySlug('daily-rental-manager').plans.map((plan) => ({
      ...plan,
      recommended: false,
    }));
    expect(defaultPlanId({ ...bySlug('daily-rental-manager'), plans })).toBe('rental-starter');
  });

  it('lists only categories that still have a published listing', () => {
    expect(categoriesIn(MOCK_LISTINGS)).toContain('communication');
    expect(categoriesIn([bySlug('legacy-sms-gateway')])).toEqual([]);
    expect(categoriesIn([bySlug('payment-gateway'), bySlug('ai-property-assistant')])).toEqual([
      'ai',
      'payments',
    ]);
  });
});
