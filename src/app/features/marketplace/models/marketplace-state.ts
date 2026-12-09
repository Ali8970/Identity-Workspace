import {
  EMPTY_QUERY,
  Installation,
  LISTING_TYPES,
  Listing,
  ListingCategory,
  ListingQuery,
  ListingType,
  PRICE_MODELS,
  PRODUCT_KEYS,
  PriceModel,
  ProductKey,
  ServiceRequestStatus,
  SortKey,
} from './marketplace.model';

/**
 * Pure Marketplace rules: filtering, sorting, URL state, and which action and status a listing
 * shows. No Angular here — every branch is unit-tested in `marketplace-state.spec.ts`.
 */

export const CATEGORIES: readonly ListingCategory[] = [
  'ai',
  'analytics',
  'account',
  'government',
  'rental',
  'communication',
  'accounting',
  'documents',
  'payments',
  'marketing',
  'valuation',
  'media',
  'facility',
  'maintenance',
];

const SORT_KEYS: readonly SortKey[] = ['popular', 'newest', 'name'];

/**
 * Folds the spellings people type interchangeably so "واتساب", "WhatsApp" and "whatsapp" all
 * meet: case, Arabic diacritics and tatweel, alef/hamza forms, alef maqsura and taa marbuta.
 */
export function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
}

function searchText(listing: Listing): string {
  return normalizeSearch(
    [
      listing.name.ar,
      listing.name.en,
      listing.tagline.ar,
      listing.tagline.en,
      listing.provider.name.ar,
      listing.provider.name.en,
      listing.category,
    ].join(' '),
  );
}

/** A trial converts to paid, so picking "Paid" keeps trial listings too. */
function matchesPrice(listing: Listing, prices: readonly PriceModel[]): boolean {
  if (prices.length === 0) {
    return true;
  }
  if (prices.includes(listing.priceModel)) {
    return true;
  }
  return listing.priceModel === 'trial' && prices.includes('paid');
}

/** Published listings that pass every filter group (OR inside a group, AND across groups). */
export function filterListings(listings: readonly Listing[], query: ListingQuery): Listing[] {
  const needle = normalizeSearch(query.q);
  return listings.filter(
    (listing) =>
      listing.status === 'published' &&
      (query.type === null || listing.type === query.type) &&
      (query.categories.length === 0 || query.categories.includes(listing.category)) &&
      matchesPrice(listing, query.prices) &&
      (query.worksWith.length === 0 ||
        listing.worksWith.some((product) => query.worksWith.includes(product))) &&
      (needle === '' || searchText(listing).includes(needle)),
  );
}

export function sortListings(
  listings: readonly Listing[],
  sort: SortKey,
  language: 'ar' | 'en',
): Listing[] {
  const name = (listing: Listing) => listing.name[language];
  const byName = (a: Listing, b: Listing) => name(a).localeCompare(name(b), language);
  const sorted = [...listings];
  switch (sort) {
    case 'newest':
      return sorted.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || byName(a, b));
    case 'name':
      return sorted.sort(byName);
    default:
      return sorted.sort((a, b) => b.popularity - a.popularity || byName(a, b));
  }
}

/** Categories that still have at least one published listing, in catalogue order. */
export function categoriesIn(listings: readonly Listing[]): ListingCategory[] {
  const present = new Set(listings.filter((l) => l.status === 'published').map((l) => l.category));
  return CATEGORIES.filter((category) => present.has(category));
}

export function hasActiveFilters(query: ListingQuery): boolean {
  return (
    query.q.trim() !== '' ||
    query.type !== null ||
    query.categories.length > 0 ||
    query.prices.length > 0 ||
    query.worksWith.length > 0
  );
}

type Params = Readonly<Record<string, string | null | undefined>>;

function pickList<T extends string>(raw: string | null | undefined, allowed: readonly T[]): T[] {
  if (!raw) {
    return [];
  }
  const wanted = raw.split(',').map((part) => part.trim());
  return allowed.filter((value) => wanted.includes(value));
}

function pickOne<T extends string>(
  raw: string | null | undefined,
  allowed: readonly T[],
): T | null {
  return allowed.find((value) => value === raw) ?? null;
}

/** Reads the browse filters off the query string; unknown values are dropped, not errors. */
export function queryFromParams(params: Params): ListingQuery {
  return {
    q: (params['q'] ?? '').slice(0, 100),
    type: pickOne<ListingType>(params['type'], LISTING_TYPES),
    categories: pickList<ListingCategory>(params['category'], CATEGORIES),
    prices: pickList<PriceModel>(params['price'], PRICE_MODELS),
    worksWith: pickList<ProductKey>(params['works'], PRODUCT_KEYS),
    sort: pickOne<SortKey>(params['sort'], SORT_KEYS) ?? EMPTY_QUERY.sort,
  };
}

/** The query string for a filter state; defaults are left out so URLs stay short. */
export function paramsFromQuery(query: ListingQuery): Record<string, string | null> {
  const list = (values: readonly string[]) => (values.length > 0 ? values.join(',') : null);
  return {
    q: query.q.trim() || null,
    type: query.type,
    category: list(query.categories),
    price: list(query.prices),
    works: list(query.worksWith),
    sort: query.sort === EMPTY_QUERY.sort ? null : query.sort,
  };
}

export function toggle<T>(values: readonly T[], value: T): T[] {
  return values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
}

/** The single primary action a listing offers the current user. */
export type ListingAction =
  | 'subscribe'
  | 'startTrial'
  | 'connect'
  | 'reconnect'
  | 'requestQuote'
  | 'resume'
  | 'checkPayment'
  | 'manage'
  | 'askOwner'
  | 'unavailable';

/**
 * Only the company owner spends or connects (product decision). The server enforces it too;
 * this only decides what is drawn. Members always get "ask the owner" — never a dead button.
 */
export function primaryAction(
  listing: Listing,
  installation: Installation | null,
  isOwner: boolean,
): ListingAction {
  if (listing.status !== 'published' && installation === null) {
    return 'unavailable';
  }
  if (!isOwner) {
    return 'askOwner';
  }
  if (installation && installation.status !== 'expired') {
    if (installation.status === 'pendingPayment') {
      return 'checkPayment';
    }
    if (installation.cancelAtPeriodEnd) {
      return 'resume';
    }
    if (
      installation.connection === 'needsAttention' ||
      installation.connection === 'disconnected'
    ) {
      return 'reconnect';
    }
    if (installation.connection === 'notConnected') {
      return 'connect';
    }
    return 'manage';
  }
  if (listing.status !== 'published') {
    return 'unavailable';
  }
  if (listing.type === 'service') {
    return 'requestQuote';
  }
  if (listing.priceModel === 'free') {
    return listing.type === 'integration' ? 'connect' : 'subscribe';
  }
  return listing.priceModel === 'trial' ? 'startTrial' : 'subscribe';
}

export type PillTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';

export interface StatusPill {
  key: string;
  tone: PillTone;
  /** ISO date for keys that name one ("Cancels on {date}"). */
  date: string | null;
}

/** The status shown for an installation; the most urgent state wins. */
export function installationPill(installation: Installation): StatusPill {
  const date = installation.periodEnd;
  if (installation.status === 'expired') {
    return { key: 'marketplace.status.expired', tone: 'danger', date: null };
  }
  if (installation.status === 'pendingPayment') {
    return { key: 'marketplace.status.pendingPayment', tone: 'warning', date: null };
  }
  if (installation.status === 'grace') {
    return { key: 'marketplace.status.grace', tone: 'warning', date };
  }
  if (installation.cancelAtPeriodEnd) {
    return { key: 'marketplace.status.cancels', tone: 'warning', date };
  }
  if (installation.connection === 'needsAttention') {
    return { key: 'marketplace.status.needsAttention', tone: 'warning', date: null };
  }
  if (installation.status === 'trial') {
    return { key: 'marketplace.status.trial', tone: 'info', date };
  }
  if (installation.connection === 'disconnected') {
    return { key: 'marketplace.status.disconnected', tone: 'neutral', date: null };
  }
  if (installation.connection === 'notConnected') {
    return { key: 'marketplace.status.notConnected', tone: 'neutral', date: null };
  }
  if (installation.connection === 'connected') {
    return { key: 'marketplace.status.connected', tone: 'success', date: null };
  }
  return { key: 'marketplace.status.active', tone: 'success', date: null };
}

export function requestPill(status: ServiceRequestStatus): StatusPill {
  const tone: Record<ServiceRequestStatus, PillTone> = {
    sent: 'info',
    viewed: 'info',
    quoted: 'success',
    accepted: 'success',
    completed: 'neutral',
    declined: 'danger',
    cancelled: 'neutral',
  };
  return { key: `marketplace.requestStatus.${status}`, tone: tone[status], date: null };
}

/** Whole-year saving against twelve monthly payments, as a rounded percentage; 0 when none. */
export function annualSavingPercent(monthly: number | null, annual: number | null): number {
  if (monthly === null || annual === null || monthly <= 0) {
    return 0;
  }
  const saving = 1 - annual / (monthly * 12);
  return saving > 0 ? Math.round(saving * 100) : 0;
}

/** The plan to preselect: the recommended one, else the first. */
export function defaultPlanId(listing: Listing): string | null {
  return (listing.plans.find((plan) => plan.recommended) ?? listing.plans[0])?.id ?? null;
}
