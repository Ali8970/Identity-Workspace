# Marketplace technical design

Status: proposal, 2026-12-09. "Existing" means verified in code (paths given). Everything else is **proposed**.

## 1. Architecture overview

```
                    ┌──────────────────────── Brooch Account SPA (this repo) ─────────────────────┐
 Owner / member ──► │ /marketplace  /marketplace/:slug  /marketplace/installed                     │
                    │   MarketplaceStore (signals) ── MARKETPLACE_API token                        │
                    │        ├─ MockMarketplaceApi   (M0: in-memory dataset, simulated latency)    │
                    │        └─ HttpMarketplaceApi   (M1+: /api/v1/marketplace/*)                  │
                    │   Checkout: existing SubscriptionApi + MoyasarTokenizationService (M1)       │
                    └──────────────┬───────────────────────────────────────────────────────────────┘
                                   │ cookie session (brooch_sid), CSRF, X-Brooch-Application: account
                    ┌──────────────▼───────────────── Brooch API (api-v2, modular monolith) ──────┐
                    │ Marketplace module (NEW): listings, categories, plans, installations,         │
                    │   connections, service requests, reviews                                      │
                    │ Package / Subscription (EXISTING): add-on feature lines, operations, renewals │
                    │ Payment (EXISTING, Moyasar) + split/payout adapter (NEW, M4)                  │
                    │ Identity (EXISTING) + OIDC provider (NEW, M3): partner clients, consent,      │
                    │   tokens, revocation; EntitlementSnapshot extended with installed apps        │
                    │ ServiceProviders (EXISTING): providers, coverage, interactions → + quotes     │
                    │ Integrations vault (NEW, M3): outbound OAuth tokens / API keys, webhooks      │
                    └──────┬──────────────────────────────┬────────────────────────────────────────┘
                           │ OIDC (code + PKCE)            │ outbound OAuth / API keys / signed webhooks
                    ┌──────▼──────────┐            ┌──────▼──────────────────┐
                    │ Partner apps    │            │ External APIs (WhatsApp, │
                    │ (L1/L2)         │            │ accounting, e-sign …)    │
                    └─────────────────┘            └──────────────────────────┘
```

## 2. Responsibilities

| Concern | SPA | Backend | Identity / OIDC | Payment provider | Partner app |
|---|---|---|---|---|---|
| Catalogue, search and filter | Render, client filter (≤200), URL state | Source of truth, server search and paging | n/a | n/a | Supplies listing content (M5) |
| Owner-only buying | Hide calls to action (`isOwner`) | **Enforce** (403) | Owner claim in session | n/a | n/a |
| Price and VAT | Display only | Compute and freeze terms | n/a | Charge | Sets list price (M5) |
| Payment | Tokenize card (Moyasar, `save_only`) | Charge, verify, operations | n/a | Card data, 3DS, splits, payouts | n/a |
| Entitlement | Read state | `EntitlementSnapshot` incl. add-ons and installed apps | Enforced at login and app access | n/a | Trusts the ID token and its claims |
| OAuth consent | Render the consent page (Account) | Persist grants | Issue codes and tokens, revoke | n/a | Redirects; exchanges the code server-side |
| Outbound credentials | Never sees them (masked status only) | Encrypted vault, refresh | n/a | n/a | Issues tokens to Brooch |
| Webhooks | n/a | Verify HMAC, idempotency, retries | n/a | Payment callbacks (existing) | Sends and receives |

## 3. Frontend design (this repo)

### 3.1 Folder structure (follows `src/app/features/*`)

```
src/app/features/marketplace/
  marketplace.routes.ts                 lazy children of the shell
  models/
    marketplace.model.ts                listing, plan, category, installation, connection, request types
    marketplace-state.ts                pure state→pill/CTA mappers (unit-tested)
  data/
    marketplace-api.ts                  MARKETPLACE_API InjectionToken + MarketplaceApi interface
    mock-marketplace-api.ts             in-memory implementation (M0)
    http-marketplace-api.ts             real implementation (M1+)
    mock/
      listings.mock.ts                  the demo dataset (fictional providers)
      installations.mock.ts             seeded installed state per demo scenario
  services/
    marketplace.store.ts                signals: listings, filters (linkedSignal from URL), derived results
    marketplace-checkout.store.ts       wizard state (plan, period, accepted, operation)
  pages/
    marketplace/marketplace.page.ts + marketplace.skeleton.ts
    listing-details/listing-details.page.ts + listing-details.skeleton.ts
    installed/installed.page.ts + installed.skeleton.ts
  ui/
    listing-card.ts  featured-card.ts  type-switch.ts  category-chips.ts
    price-summary.ts  status-pill.ts  permission-list.ts  plan-picker.ts
    subscribe-dialog.ts  connect-dialog.ts  quote-dialog.ts  demo-banner.ts
```

### 3.2 Routes (proposed)

These are added to `app.routes.ts` under the existing shell and `onboardingGuard` children:

```ts
{ path: 'marketplace', loadChildren: () => import('./features/marketplace/marketplace.routes') }
// marketplace.routes.ts
[
  { path: '', loadComponent: () => import('./pages/marketplace/marketplace.page') },
  { path: 'installed', loadComponent: () => import('./pages/installed/installed.page') },
  { path: ':slug', loadComponent: () => import('./pages/listing-details/listing-details.page') },
]
```

- No permission or owner guard (project rule: permissions gate actions, not routes).
- `installed` is declared before `:slug`.
- Sidebar: one item `{ route: '/marketplace', labelKey: 'shell.marketplace', icon: 'marketplace' }` after `/applications` in `shell-layout.ts` `personal[]`, plus a new icon in `shell-sidebar`.

### 3.3 API boundary (what makes mocks swappable)

```ts
export interface MarketplaceApi {
  listings(query: ListingQuery): Observable<Page<ListingSummary>>;
  listing(slug: string): Observable<ListingDetails>;
  categories(): Observable<Category[]>;
  installations(): Observable<Installation[]>;          // subscriptions + connections
  serviceRequests(): Observable<ServiceRequest[]>;
  subscribe(req: { listingId: string; planId: string; period: BillingPeriod }): Observable<PurchaseResult>;
  changePlan(installationId: string, planId: string): Observable<PurchaseResult>;
  cancel(installationId: string): Observable<Installation>;     // at period end
  resume(installationId: string): Observable<Installation>;
  startConnection(installationId: string): Observable<{ authorizeUrl: string | null }>;
  disconnect(installationId: string): Observable<Installation>;
  requestQuote(req: QuoteRequest): Observable<ServiceRequest>;
}
export const MARKETPLACE_API = new InjectionToken<MarketplaceApi>('MARKETPLACE_API');
```

- **Wiring:** provided in `marketplace.routes.ts` `providers: [{ provide: MARKETPLACE_API, useClass: environment.marketplaceMock ? MockMarketplaceApi : HttpMarketplaceApi }]`. The mock code ships only in the lazy chunk.
- **The mock** returns `of(data).pipe(delay(300–600ms))` and keeps state in signals for the session (resets on reload), so subscribing really changes Installed.
- **Demo scenarios** are selected with `?demo=fail-payment|pending|integration-error` (mock only), to show the failure journeys.
- **Never intercept real HTTP for mocks.** The mock is a provider, so the interceptors, loading bar and error banner behave identically when real.
- **Mock-flagged UI:** `MarketplaceApi.isDemo` drives the "Demo data" banner and the "Demo" rating pill.
- **Real reads** use `httpResource` (project decision) inside `HttpMarketplaceApi` consumers. Writes use `HttpClient`. All of it goes through the existing interceptors: no tenant id in paths, and no price, amount or status in requests (the same rules as subscription).

### 3.4 State

- **`MarketplaceStore`:**
  - `query` is derived from route query params (`withComponentInputBinding` inputs into a `linkedSignal`).
  - `results = computed(filter + sort + search)` for the mock or a small catalogue. Server-side when `total > 200`.
  - `installedById = computed(map)` drives the card pills.
- **Owner flag:** `isOwner = computed(() => session.currentTenant()?.isOwner === true)`. There is no new API.
- **Checkout:** `MarketplaceCheckoutStore` holds `{ listingId, planId, period, operationId }` breadcrumbs only (like `CheckoutStore`). It resumes from server state, never from storage.
- **Pure mappers:** `ctaFor(listing, installation, isOwner)` and `pillFor(installation)` are pure functions, so they are heavily unit-tested.

### 3.5 Real checkout reuse (M1)

- The marketplace purchase returns the same operation shape as `SubscriptionChangeResult` (`operationId`, `requiresPayment`, `paymentConfiguration`).
- The SPA reuses `MoyasarTokenizationService`, `/subscription/payment` and the `/onboarding/payment-*` result screens, with a new `CheckoutStore.flow = 'marketplace'` that routes results back to `/marketplace/installed`.
- The no-price and verify-before-success rules in `identity-domain.mdc` apply unchanged.

### 3.6 i18n

New `marketplace.*` and `shell.marketplace` keys in `public/i18n/ar.json` and `en.json` (parity checked). Listing content comes from the API with `nameAr/nameEn`-style pairs and is chosen with `LanguageService.pick`.

## 4. Data model (backend, proposed)

```
Publisher (1)──(n) Listing (n)──(n) Category
                    │  type: BroochAddOn | PartnerApp | Service
                    │  billing: BroochBilled | ListingOnly | Quote
                    │  integrationLevel: L0..L4
                    │  status: Draft | InReview | Published | Suspended | Retired
                    ├──(n) PricingPlan (period Monthly|Annual, price, trialDays, featureCode?)
                    ├──(n) ListingPermission (scope, purposeAr/En)
                    ├──(n) ListingMedia, ListingFaq, WorksWith(applicationKey)
                    ├──(0..1) OAuthClient (partner apps: clientId, redirectUris, allowedScopes)
                    └──(0..1) ServiceProviderRef → ServiceProviders.ServiceProvider (existing)

Tenant (1)──(n) Installation  (listingId, planId, status, currentPeriodEnd, cancelAtPeriodEnd,
                               subscriptionLineId?)          ← entitlement source
Installation (1)──(0..1) Connection (state, grantedScopes, connectedAt, lastError)
                               └─ secrets in IntegrationVault (encrypted, never returned)
Tenant (1)──(n) ServiceRequest (listingId, providerId, status, details, timestamps)
Installation (1)──(n) PaymentRef → Subscription operations / Payment (existing)
Publisher (1)──(n) PayoutStatement (period, gross, fee, net, status)   (M4)
Installation (1)──(0..1) Review (rating, text; only if installed ≥ N days)   (later)
```

**Mapping to existing code:**

- **BroochAddOn:** maps to a `Sellable` **package feature** (`FeatureCatalogEntry`, `FeatureType.Application|Quantity`, `applicationKey`). Buying one adds a feature line to the tenant's subscription (M1 backend: an "add-on line" or a package-change-with-delta operation).
- **Entitlement:** extend `EntitlementSnapshot.IncludedApplications/Features` with active installations, so `ApplicationAccessDenial` covers marketplace apps without a second access system.
- **Partner apps:** add `Publisher` and `Kind = FirstParty|Partner` alongside `ApplicationDefinition` (or link Listing to it). Trusted origins are already modelled there.
- **Services:** `Listing.ServiceProviderRef` reuses the existing provider, coverage and interaction tracking. `ServiceRequest` is new. The existing `InteractionEventType.Contacted` is recorded on submit.

## 5. API (proposed; tenant-facing under `/api/v1/marketplace`)

| Method | Path | Notes |
|---|---|---|
| GET | `/marketplace/listings?type&category&price&worksWith&q&sort&page&pageSize` | Published only; per-tenant `installation` summary embedded |
| GET | `/marketplace/listings/{slug}` | Details, plans, permissions, FAQs, related |
| GET | `/marketplace/categories` | |
| GET | `/marketplace/installations` | Subscriptions and connections for the tenant |
| POST | `/marketplace/installations` | `{ listingId, planId, period }`. **Owner-only.** Returns an operation like `POST /subscriptions` |
| PUT | `/marketplace/installations/{id}/plan` | `{ planId }`; upgrade now or downgrade at renewal (server decides) |
| POST | `/marketplace/installations/{id}/cancel` | At period end |
| POST | `/marketplace/installations/{id}/resume` | |
| POST | `/marketplace/installations/{id}/connection` | Returns `{ authorizeUrl }` (outbound) or starts inbound consent |
| DELETE | `/marketplace/installations/{id}/connection` | Revoke |
| GET/POST | `/marketplace/service-requests` | `{ listingId, providerId, city, preferredDate, notes }` |
| GET | `/subscriptions/history` | Invoices and past operations (needed for Installed → billing link) |

- **Body rules:** no price, amount or status in any body.
- **Unsafe calls:** CSRF on every unsafe call.
- **Owner rule:** owner-only writes return `403 Auth.PermissionDenied`, which the existing global error banner handles.

## 6. Identity architecture for the ecosystem

Four separate concepts (don't conflate them):

| Concept | Question it answers | Where |
|---|---|---|
| **Authentication** | Who is this person? | Brooch Identity: cookie session today, plus OIDC ID tokens for partners (M3) |
| **Authorization** | What may this member do inside an app? | Roles and permissions per application (existing `/roles`, `/me.permissions`) |
| **Entitlement** | Has the company paid for or installed this? | `EntitlementSnapshot` (existing) plus installations (new) |
| **Integration** | Is this external system connected, and with which scopes? | Connection plus vault (new) |

**First-party apps:** unchanged. Cookie on `.brooch.sa`, `?intentId=` hand-off, registry `baseUrl`.

**Partner apps (M3):** Brooch Identity becomes an **OpenID Connect provider**.

- **Flow:** **authorization code + PKCE** only. No implicit flow and no password grant.
- **Endpoints:** `/connect/authorize` (on Account's origin, reusing the logged-in cookie session and the company picker), `/connect/token`, `/connect/revoke`, `/.well-known/openid-configuration`, and JWKS.
- **Clients:** one per partner listing, with exact-match redirect URIs, created on listing approval.
- **Scopes:** each maps to Brooch permission keys and is shown with its purpose. Consent is recorded per tenant.
- **Tokens:**
  - The access token is short-lived (≈10 min) and audience-bound to the partner.
  - The refresh token rotates.
  - Claims: `sub` (user), `tid` (tenant), `tmid` (membership), `roles` filtered to the partner app.
- **Tenant isolation:** every partner API call is resolved against `tid`. A token never crosses tenants.
- **Revocation:** cancel, uninstall, disconnect, member removal or tenant suspension revokes the grants. This hooks into the existing session-revocation events.
- **Implementation recommendation:** OpenIddict inside api-v2 Identity. This keeps one user store, one session and the existing entitlement checks. A hosted IdP would duplicate the user store and tenant model. *Approval needed.*
- **Never:** share `brooch_sid` or first-party tokens with partners; let partners embed the Brooch login form; accept tokens from partners as Brooch sessions.

**Outbound integrations (M3):**

- Brooch's backend is the OAuth client of the external service.
- Tokens and API keys are encrypted at rest (KMS or Data Protection keys) and scoped per tenant.
- They are refreshed server-side, and the SPA sees only `Connection.state`.
- **Webhooks in:** HMAC signature, timestamp tolerance, idempotency key, and an allow-listed source.
- **Webhooks out (to partners):** signed, retried with backoff, with a delivery log.

## 7. Payment architecture

- **First-party add-ons (M1):** the existing Subscription/Payment modules. An add-on line on the tenant's subscription, with proration computed server-side. Moyasar tokenization stays browser → provider.
- **Brooch-billed partner apps (M4):**
  - Brooch is the merchant of record and issues ZATCA-compliant invoices.
  - Each charge records the gross amount, Brooch fee and partner net.
  - Payouts use **Moyasar platform split or Payout** if confirmed (KYC, refunds on split charges, settlement timing must be confirmed with Moyasar). Otherwise a monthly bank transfer from the payout statements.
- **Refunds:** operator-initiated only, through the payment module (`Refunded` state exists). Access is revoked when the refund completes.
- **Duplicates:** a unique `(tenantId, listingId)` constraint for active installations. `POST` is idempotent by operation.

## 8. Security checklist

- Owner-only enforced server-side; UI gating is cosmetic.
- No card data on a Brooch origin. No secrets in environment files (the Moyasar publishable key arrives per purchase, as today).
- Partner listing review covers redirect URIs, scopes requested versus needed, data handling, privacy policy, and security questionnaire answers.
- CSP: partner logos and media are served from Brooch storage (the existing FileStorage module), not hotlinked.
- Content from partners is rendered as text. Rich descriptions use a restricted markdown subset, sanitised (no `bypassSecurityTrust*`).
- Audit log: install, cancel, connect, disconnect and consent grants, with actor and tenant.
- Rate limits on quote requests (spam to providers).

## 9. Mock data design (M0)

- `listings.mock.ts` holds the 14 listings below, all typed as `ListingDetails`, with AR and EN content.
- Logos are simple generated SVG monograms in `public/images/marketplace/demo/`. **No real company logos.**
- Every partner and service provider name is **fictional** and suffixed in data with `isDemo: true`. The UI shows the "Demo data" banner and the "Demo" pill on ratings.
- Prices are illustrative SAR, VAT-inclusive, and labelled demo.

| # | Listing (EN) | Type | Provider (fictional) | Category | Billing / price (demo) | Integration | Works with |
|---|---|---|---|---|---|---|---|
| 1 | AI Property Assistant | Brooch add-on | Brooch | AI | 149 SAR/mo, 14-day trial | n/a | MOS, SOS, LOS |
| 2 | Advanced Reports | Brooch add-on | Brooch | Analytics | 99 SAR/mo | n/a | All |
| 3 | Extra seats (10) | Brooch add-on | Brooch | Account | 120 SAR/mo | n/a | All |
| 4 | Ejar contract sync | Brooch integration | Brooch | Government | Included with RE MOS | L3 | MOS |
| 5 | Daily Rental Manager | Partner app | "Rawhah Stays (demo)" | Short-term rental | 199 SAR/mo | L2 | MOS |
| 6 | WhatsApp Messaging | Partner app | "Wasl Chat (demo)" | Communication | From 79 SAR/mo + usage note | L3 | SOS, MOS |
| 7 | Accounting & e-invoicing | Partner app | "Daftar Books (demo)" | Accounting | 129 SAR/mo | L2 | MOS, SOS |
| 8 | Electronic Signature | Partner app | "Tawqee Sign (demo)" | Documents | 59 SAR/mo, trial | L2 | MOS, DOS |
| 9 | Payment Gateway | Partner app (listing-only) | "Sadad Pay Hub (demo)" | Payments | Free to connect; provider fees apply | L3 | MOS |
| 10 | Marketing Automation | Partner app | "Nashr Flow (demo)" | Marketing | 249 SAR/mo | L2 | LOS, SOS |
| 11 | Property Valuation | Service | "Qeemah Valuers (demo)" | Valuation | Quote | L0 | AOS, IOS |
| 12 | Property Photography & 360° | Service | "Lens Estate (demo)" | Marketing services | Quote | L0 | LOS |
| 13 | Property Management Services | Service | "Amanah FM (demo)" | Facility management | Quote | L0 | MOS |
| 14 | Inspection & Maintenance | Service | "Fahs Pro (demo)" | Maintenance | Quote | L0 | MOS |

Each listing also carries:

- Cover, 2–3 screenshots, a short and a long description, the problem solved, 4–6 features, 3 how-it-works steps.
- Plans, permissions with purposes, FAQs, a demo rating (4.1–4.8), a popularity score, `publishedAt` (for "Newest"), and `status: Published`.
- One listing has `status: Suspended`, to test that it's hidden.
