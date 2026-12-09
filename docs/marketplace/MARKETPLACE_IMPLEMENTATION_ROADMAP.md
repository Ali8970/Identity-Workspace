# Marketplace implementation roadmap

Status: proposal, 2026-12-09. **Nothing starts until the product owner approves this roadmap and the decisions in §9.**

**Priority:** Critical (blocks the phase) · High · Medium · Low.

| Phase | Name | Where |
|---|---|---|
| **M0** | Demo on mock data | Frontend only, this repo |
| **M1** | Brooch add-ons for real | Backend + frontend |
| **M2** | Services for real | Backend + Landlord + Account |
| **M3** | Identity and integrations | OIDC + vault |
| **M4** | Partner billing | Split payments, payouts |
| **M5** | Partner portal | Separate app |
| **L** | Later | n/a |

---

## MVP = M0 (complete journey, mock data)

Delivers every journey (discover, details, subscribe, connect, quote, Installed, failures) on realistic, clearly labelled demo data, behind an API boundary that M1+ swaps to real endpoints.

| ID | Task | Business objective | Frontend | Backend | Depends on | Acceptance criteria | Tests | Priority |
|---|---|---|---|---|---|---|---|---|
| M0-01 | Feature skeleton and routes | Marketplace reachable | `features/marketplace/` folders, `marketplace.routes.ts`, three lazy pages, `installed` before `:slug` | n/a | n/a | `/marketplace`, `/marketplace/installed` and `/marketplace/:slug` render inside the shell; no route guard beyond the shell's | Route unit test; E-01, E-19 | Critical |
| M0-02 | Sidebar item | Discoverability | `shell.marketplace` key (AR "السوق", EN "Marketplace"), icon, item after `/applications` in `shell-layout.ts` | n/a | M0-01 | Item visible to every member; `aria-current` on marketplace routes | `shell-sidebar.spec` update; visual baseline refresh **(approved UI change)** | Critical |
| M0-03 | Models and API boundary | Swappable data | `marketplace.model.ts`, `MarketplaceApi` interface, `MARKETPLACE_API` token, provider switch by `environment.marketplaceMock` | n/a | M0-01 | Pages depend only on the token; switching the flag needs no page change | Type checks; M-01…M-04 | Critical |
| M0-04 | Demo dataset | Realistic demo | `listings.mock.ts` (14 listings, AR/EN), fictional SVG monograms, seeded installations, `?demo=` scenarios | n/a | M0-03 | No real company names or logos; every partner `isDemo`; one suspended listing hidden | Dataset lint test (fictional names list, required fields) | Critical |
| M0-05 | Pure state mappers | Correct calls to action and statuses | `ctaFor`, `pillFor`, price-summary formatting, filter, sort, search | n/a | M0-03 | Every state and owner/member combination mapped | U-01…U-14, 100% branches | Critical |
| M0-06 | Marketplace page | Discovery | Header + search, demo banner, featured row, type switch, category chips, price and works-with filters, sort, grid, URL state | n/a | M0-04, M0-05 | Filters in the URL survive reload; empty, no-match and skeleton states | C-01…C-03; E-02, E-03, E-13 | Critical |
| M0-07 | Listing card and shared UI | Consistency | `listing-card`, `featured-card`, `status-pill`, `price-summary`, `demo-banner`, `permission-list` | n/a | M0-05 | Whole card is one link; AXE clean; light and dark | C-01; E-18 | High |
| M0-08 | Details page | Informed decision | Overview, problem, features, how it works, screenshots, plans, permissions, provider, FAQs (disclosure), related; sticky mobile call to action | n/a | M0-07 | h1 focused; unknown slug shows a not-found empty state | C-04; E-04, E-20 | Critical |
| M0-09 | Owner gating | Only owners spend | `isOwner` computed from the session; calls to action replaced for members | n/a | M0-05 | Members never see an actionable buy, connect or quote control | U-11; E-14 | Critical |
| M0-10 | Subscribe wizard (simulated) | Purchase journey | 3-step dialog, simulated payment with success / fail / pending, result states, toast | n/a | M0-08, M0-09 | Installs appear in Installed and on cards; failure grants nothing; retry works | C-05, C-06; E-05, E-06, E-09 | Critical |
| M0-11 | Connect flow (simulated) | Integration journey | Scope review, simulated consent, configuration step, connection states | n/a | M0-08 | Deny gives Not connected; error gives Needs attention, then Reconnect | C-07; E-10 | High |
| M0-12 | Quote request | Services journey | Signal Forms dialog, coverage-aware provider, confirmation | n/a | M0-08 | Request appears as Sent | C-08; E-15 | High |
| M0-13 | Installed page | Manage | Tabs (subscriptions, connections, requests), manage menu (change plan, cancel, resume, disconnect), link to `/subscription` | n/a | M0-10…12 | All states render; members read-only | C-09; E-07, E-11, E-12 | Critical |
| M0-14 | Working space reflection (demo) | Show entitlement effect | Read-only: a demo-installed Brooch app shows as active on Working space **only in demo mode** | n/a | M0-13 | No change to Working space behaviour when the flag is off | E-08; existing applications e2e unchanged | Medium |
| M0-15 | Skeletons, i18n, RTL, accessibility polish | Quality bar | Three skeletons, full AR/EN keys, RTL check, AXE | n/a | M0-06…13 | Parity check passes; 0 AXE violations | E-16, E-17, E-18 | High |
| M0-16 | Demo sign-off | Stakeholder review | Demo script document; flag default **off** in prod | n/a | all M0 | Test plan §5 criteria met | Full suite | Critical |

## M1: Brooch add-ons for real

| ID | Task | Business objective | Frontend | Backend | Depends on | Acceptance criteria | Tests | Priority |
|---|---|---|---|---|---|---|---|---|
| M1-01 | Marketplace module and catalogue API | Real listings | `HttpMarketplaceApi` reads (`httpResource`) | Listing, Category, PricingPlan, Media, Permission entities; `GET /marketplace/listings|{slug}|categories` | M0-03 | Published listings served AR/EN with paging | API integration tests; e2e with route mocks | Critical |
| M1-02 | Add-on purchase | Recurring revenue | Wire the wizard to the real operation; `CheckoutStore.flow='marketplace'` reusing Moyasar and result screens | `POST /marketplace/installations` creates an add-on line or a package delta on the tenant subscription, returning an operation (`requiresPayment`, `paymentConfiguration`) | M1-01 | Verified payment activates; failure grants nothing; idempotent | B-01; e2e E-06/E-09 with mocks | Critical |
| M1-03 | Entitlement extension | Access follows purchase | Working space reflects real installs (from `/me`) | `EntitlementSnapshot` includes active installations; `/me.availableApplications` updated | M1-02 | Buying an app add-on makes it launchable after re-auth or refresh | Backend unit; E-08 real | Critical |
| M1-04 | Change plan, cancel, resume | Lifecycle | Manage menu wired | Proration (upgrade now), downgrade at renewal, cancel at period end, resume | M1-02 | Scenarios 11–14 pass | B-02, B-03 | High |
| M1-05 | Owner-only enforcement | Spend control | n/a | 403 for non-owners on all writes | M1-02 | Member write returns `Auth.PermissionDenied` | API tests | Critical |
| M1-06 | Subscription history | Billing transparency | Link from Installed; history list on `/subscription` (separately approved) | `GET /subscriptions/history` | M1-02 | Past operations and invoices listed | Unit + e2e | Medium |
| M1-07 | Grace and expiry handling | Revenue protection | Grace and Expired pills | Renewal failure sets Grace, then Expired; revoke entitlement | M1-03 | B-04 | Backend + e2e | High |
| M1-08 | Operator curation | Catalogue quality | n/a | Administration CRUD for listings, featured flag, categories | M1-01 | Operator can publish and suspend | Admin app tests | High |

## M2: Services for real

| ID | Task | Business objective | Frontend | Backend | Depends on | Acceptance criteria | Tests | Priority |
|---|---|---|---|---|---|---|---|---|
| M2-01 | Link listings to ServiceProviders | Reuse existing supply | Service details show real providers and coverage | `Listing.ServiceProviderRef`; expose published providers to Account (tenant-scoped browse) | M1-01 | Published providers appear as Service listings | API tests | High |
| M2-02 | Quote requests | Lead generation | Quote dialog wired; Requests tab real | `ServiceRequest` entity and API; record `Contacted` interaction | M2-01 | Request stored; provider notified (Notifications module) | B-09 | High |
| M2-03 | Provider response | Close the loop | Status updates in Installed | Provider-facing response (Administration first, provider portal later) | M2-02 | Quoted, Accepted, Completed states flow | e2e | Medium |
| M2-04 | Landlord parity | One directory | n/a | Landlord `service-requests` and Account read the same requests | M2-02 | No duplicate request systems | Cross-app test | Medium |

## M3: Identity and integrations

| ID | Task | Business objective | Frontend | Backend | Depends on | Acceptance criteria | Tests | Priority |
|---|---|---|---|---|---|---|---|---|
| M3-01 | OIDC provider | Third-party SSO without sharing tokens | Consent page in Account (`/oauth/consent`) | OpenIddict (recommended) in Identity: authorize (code + PKCE), token, revoke, discovery, JWKS | Decision D3 | Partner test client logs in; token carries `tid`, `tmid` | Security tests; B-06 | Critical |
| M3-02 | Partner client registry | Controlled access | n/a | OAuth client per partner listing; exact redirect URIs; scope ↔ permission map | M3-01 | Unknown redirect rejected | Unit | Critical |
| M3-03 | Consent and revocation | User control | Connect / Disconnect wired | Grants per tenant; revoke on disconnect, cancel, member removal, tenant suspension | M3-01 | B-07, B-08 | Integration tests | Critical |
| M3-04 | Outbound connection vault | Connect external services | Connection states; API-key form (masked) | Encrypted token and key storage, refresh jobs, connection health | M1-01 | Secrets never returned to the client | Security review | High |
| M3-05 | Webhooks | Reliable integrations | n/a | Signed inbound and outbound webhooks, retries, delivery log | M3-04 | HMAC verified; replay rejected | Unit + integration | High |
| M3-06 | First integrations | Proof of value | Listings go live | Ejar sync (first-party L3), then one e-invoicing partner, one WhatsApp partner | M3-04 | Each passes the partner review checklist | UAT | High |

## M4: Partner billing

| ID | Task | Business objective | Frontend | Backend | Depends on | Acceptance criteria | Tests | Priority |
|---|---|---|---|---|---|---|---|---|
| M4-01 | Payment provider capability check | De-risk payouts | n/a | Confirm Moyasar split, sub-merchant and payout: KYC, refunds on splits, settlement; choose split vs manual payouts | Decision D1 | Written decision with provider confirmation | n/a | Critical |
| M4-02 | Brooch-billed partner plans | Revenue share | Partner plans purchasable | Gross / fee / net per charge; ZATCA-compliant invoices as merchant of record | M4-01, M1-02 | Ledger reconciles to provider settlement | Finance UAT | Critical |
| M4-03 | Payout statements | Partner trust | n/a | Monthly statements; payout execution | M4-02 | Statements match the ledger | Unit + UAT | High |
| M4-04 | Refund workflow | Customer protection | Refund shown in history | Operator refund; access revoked; partner share reversed | M4-02 | B-05 | Integration | High |

## M5: Partner portal (separate app)

| ID | Task | Business objective | Frontend | Backend | Depends on | Acceptance criteria | Tests | Priority |
|---|---|---|---|---|---|---|---|---|
| M5-01 | Partner accounts and verification | Supply growth | New Partner Portal app (Angular, same standards) | Publisher entity; KYC (CR, VAT, FAL licence where relevant, bank) | M4-01 | Verified partner can sign in | e2e | High |
| M5-02 | Listing submission and review | Quality at scale | Listing editor AR/EN, media, plans, scopes, redirect URIs | Draft → InReview → Published workflow; operator review queue and checklist | M5-01, M3-02 | Operator approves or rejects with reasons | e2e | High |
| M5-03 | Partner analytics | Partner retention | Dashboard: views, installs, conversion, MRR, payouts | Aggregations from interactions and installations | M5-02 | Numbers match the ledger and events | Unit | Medium |

## Later (L)

| ID | Task | Priority |
|---|---|---|
| L-01 | Reviews and ratings from verified installs only (≥14 days), with moderation | Medium |
| L-02 | Personalised recommendations ("companies like yours use…") | Medium |
| L-03 | Private offers / negotiated pricing (extend private packages) | Low |
| L-04 | Usage-based billing (WhatsApp messages, AI credits) with metering | Medium |
| L-05 | Commission on completed service jobs (payment through Brooch) | Medium |
| L-06 | Embedded partner UI inside Brooch apps (L4) | Low |
| L-07 | Bundles (add-on + service packages) | Low |

---

## Sequencing summary

```
M0 (frontend demo) ──► stakeholder sign-off
        │
        ├─► M1 add-ons (needs backend catalogue + add-on purchase)  ──► M4 partner billing ──► M5 portal
        ├─► M2 services (reuses ServiceProviders)
        └─► M3 OIDC + integrations (can start in parallel with M1 on the backend)
```

Rough order of size, to refine with the team: M0 ≈ 3–4 frontend weeks. M1 ≈ 4–6. M2 ≈ 3. M3 ≈ 6–8 (security review included). M4 ≈ 4–6 (depends on the provider). M5 ≈ 6+.

## §9. Decisions that need your approval

| ID | Decision | Recommendation |
|---|---|---|
| D1 | Revenue share on Brooch-billed partner apps | 0% listing-only; **10–15%** Brooch-billed; review after 12 months |
| D2 | Do services ever take payment through Brooch? | Not in M2 (referral and quote only); revisit commission in L-05 |
| D3 | OIDC provider: in-house (OpenIddict) or hosted IdP | **In-house OpenIddict** in api-v2 Identity |
| D4 | Who reviews partner apps, and what the checklist is | Brooch operations + security, a lighter checklist than AppExchange at launch |
| D5 | Refund policy | Pro-rata refunds for annual plans within 14 days; no refunds on monthly; operator discretion |
| D6 | M0 demo exposure | Behind `marketplaceMock` + feature flag; dev and staging only, never prod |
| D7 | Arabic name | **"السوق"** (alternative: "متجر التطبيقات") |
| D8 | Add-on billing cycle | Co-terminus with the package (one invoice) **or** independent cycles. Recommend **co-terminus** |
| D9 | Sidebar and Working space changes | Approve the one new sidebar item (M0-02) and the demo-only Working space reflection (M0-14) |
