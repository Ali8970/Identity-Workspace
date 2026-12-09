/**
 * Marketplace domain types (M0 demo).
 *
 * The shape is what the real `/api/v1/marketplace/*` endpoints are proposed to return
 * (docs/marketplace/MARKETPLACE_TECHNICAL_DESIGN.md §4–5). Until they exist the data comes
 * from `MockMarketplaceApi`; pages only ever see these types, never the source.
 */

/** Both languages of a piece of listing copy; pick one with `LanguageService.pick`. */
export interface LocalizedText {
  ar: string;
  en: string;
}

/** What a listing is — it decides the call to action, never the store it sits in. */
export type ListingType = 'brooch' | 'integration' | 'service';

export const LISTING_TYPES: readonly ListingType[] = ['brooch', 'integration', 'service'];

export type ListingCategory =
  | 'ai'
  | 'analytics'
  | 'account'
  | 'government'
  | 'rental'
  | 'communication'
  | 'accounting'
  | 'documents'
  | 'payments'
  | 'marketing'
  | 'valuation'
  | 'media'
  | 'facility'
  | 'maintenance';

/** How the listing is paid for, as shown on a card and used by the price filter. */
export type PriceModel = 'free' | 'trial' | 'paid' | 'quote';

export const PRICE_MODELS: readonly PriceModel[] = ['free', 'trial', 'paid', 'quote'];

/** The six Brooch products a listing can work with (launcher codes). */
export type ProductKey = 'mos' | 'sos' | 'los' | 'aos' | 'dos' | 'ios';

export const PRODUCT_KEYS: readonly ProductKey[] = ['mos', 'sos', 'los', 'aos', 'dos', 'ios'];

/**
 * How deep the listing reaches into Brooch:
 * - `none`: a Brooch add-on, part of the subscription;
 * - `referral`: a service — Brooch passes the request on, no data exchange;
 * - `api`: a partner app reads or writes Brooch data after OAuth consent;
 * - `outbound`: Brooch connects to the partner's service with the company's credentials.
 */
export type IntegrationLevel = 'none' | 'referral' | 'api' | 'outbound';

export type BillingPeriod = 'monthly' | 'annual';

export type SortKey = 'popular' | 'newest' | 'name';

export interface ListingProvider {
  name: LocalizedText;
  /** Brooch's own listing ("By Brooch"). */
  isBrooch: boolean;
  /** A partner Brooch has verified. Always false for unverified partners. */
  verified: boolean;
  /** Support promise shown on the details page, e.g. "Replies within one business day". */
  support: LocalizedText;
}

export interface PricingPlan {
  id: string;
  name: LocalizedText;
  /** Display only, VAT included. `null` when the plan has no monthly option. */
  monthlyPrice: number | null;
  /** Display only, VAT included, for a whole year. `null` when there is no annual option. */
  annualPrice: number | null;
  trialDays: number | null;
  highlights: LocalizedText[];
  recommended?: boolean;
}

export interface ListingPermission {
  key: string;
  label: LocalizedText;
  /** Why the listing needs it — shown before anything is approved. */
  purpose: LocalizedText;
}

export interface ListingFaq {
  question: LocalizedText;
  answer: LocalizedText;
}

export interface Listing {
  id: string;
  slug: string;
  type: ListingType;
  category: ListingCategory;
  name: LocalizedText;
  /** One line for the card. */
  tagline: LocalizedText;
  description: LocalizedText;
  problem: LocalizedText;
  features: LocalizedText[];
  steps: LocalizedText[];
  provider: ListingProvider;
  /** Up to two letters drawn as the listing's mark; no real logos in the demo. */
  monogram: string;
  /** CSS colour for the mark and card stripe. */
  accent: string;
  priceModel: PriceModel;
  /** Lowest monthly price across plans, for "From X / month". Display only. */
  fromMonthlyPrice: number | null;
  currency: string;
  /** Extra price note, e.g. "Provider fees apply". */
  priceNote: LocalizedText | null;
  plans: PricingPlan[];
  permissions: ListingPermission[];
  requirements: LocalizedText[];
  integrationLevel: IntegrationLevel;
  worksWith: ProductKey[];
  faqs: ListingFaq[];
  relatedSlugs: string[];
  /** `null` = no rating to show. Demo ratings are labelled as such on screen. */
  rating: number | null;
  ratingCount: number;
  popularity: number;
  /** ISO date; drives "Newest". */
  publishedAt: string;
  featured: boolean;
  status: 'published' | 'suspended';
  /** Fictional content — the page shows the demo banner while any is on screen. */
  isDemo: boolean;
}

export type InstallationStatus = 'trial' | 'active' | 'pendingPayment' | 'grace' | 'expired';

export type ConnectionState = 'notConnected' | 'connected' | 'needsAttention' | 'disconnected';

/** A listing the company has added: a subscription, a connection, or both. */
export interface Installation {
  id: string;
  listingId: string;
  planId: string | null;
  period: BillingPeriod | null;
  status: InstallationStatus;
  /** Cancelled, but access lasts until `periodEnd`. */
  cancelAtPeriodEnd: boolean;
  /** ISO date the current period (or trial) ends; `null` for free listings. */
  periodEnd: string | null;
  /** `null` when the listing has nothing to connect. */
  connection: ConnectionState | null;
  /** Included with the company's package — nothing to cancel here. */
  included: boolean;
}

export type ServiceRequestStatus =
  'sent' | 'viewed' | 'quoted' | 'accepted' | 'declined' | 'completed' | 'cancelled';

export interface ServiceRequest {
  id: string;
  listingId: string;
  /** Geo city id from `GET /geo/cities`. */
  cityId: string;
  /** The city's name, kept for display. */
  city: LocalizedText;
  preferredDate: string;
  notes: string;
  contactName: string;
  /** Where the provider replies. */
  contactEmail: string;
  status: ServiceRequestStatus;
  createdAt: string;
}

export interface SubscribeRequest {
  listingId: string;
  planId: string;
  period: BillingPeriod;
}

/** What a purchase came to. Mirrors the real operation's settled outcomes. */
export type PurchaseOutcome = 'success' | 'failed' | 'pending';

export interface PurchaseResult {
  outcome: PurchaseOutcome;
  /** Present once something was created (success, or a payment still being confirmed). */
  installation: Installation | null;
}

export interface QuoteRequest {
  listingId: string;
  /** Geo city id from `GET /geo/cities` — what a real request is keyed on. */
  cityId: string;
  /** The picked city's name, for display in Installed. */
  city: LocalizedText;
  preferredDate: string;
  notes: string;
  contactName: string;
  /** Where the provider replies. */
  contactEmail: string;
}

/** The browse filters, all mirrored in the URL. */
export interface ListingQuery {
  q: string;
  type: ListingType | null;
  categories: ListingCategory[];
  prices: PriceModel[];
  worksWith: ProductKey[];
  sort: SortKey;
}

export const EMPTY_QUERY: ListingQuery = {
  q: '',
  type: null,
  categories: [],
  prices: [],
  worksWith: [],
  sort: 'popular',
};
