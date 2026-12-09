# Marketplace test plan

Status: proposal, 2026-12-09.

**Frameworks (existing):**

- **Vitest** via `ng test` for unit and component tests.
- **Playwright** in `e2e/` with `installApiMocks(page, 'active' | …)`, plus visual snapshots (`e2e/visual.spec.ts`).

**Gates:** `npm run lint`, `ng build`, `ng test`, `npm run e2e`, i18n AR/EN parity.

## 1. Unit tests (Vitest)

### Pure logic (`models/marketplace-state.ts`, store selectors)

| ID | Case | Expectation |
|---|---|---|
| U-01 | Listing filter by type | Only listings of that type |
| U-02 | Category filter, multiple categories | OR within the category, AND across filter groups |
| U-03 | Price filter Free / Trial / Paid / Quote | Trial counts as Paid + Trial; a quote is never "Free" |
| U-04 | Works-with filter | Matches any selected `applicationKey` |
| U-05 | Search AR and EN, case and diacritics insensitive | "واتساب", "whatsapp" and "WhatsApp" all match |
| U-06 | Sort popular / newest / name (locale-aware AR collation) | Stable order; ties broken by name |
| U-07 | Pagination (server mode) | Page and size pass through; total shown |
| U-08 | Query to and from the URL | Round-trips; unknown values ignored |
| U-09 | Suspended or retired listings | Never in results |
| U-10 | `ctaFor()`, owner × each installation state | Subscribe / Trial / Connect / Quote / Open / Manage / Upgrade / Reconnect / Resume |
| U-11 | `ctaFor()`, non-owner | Always "Ask the company owner", never an action |
| U-12 | `pillFor()`, every state | Correct label key and tone; colour always paired with text |
| U-13 | Price summary | "From X/mo", the annual saving, the trial wording "Free for N days, then X" |
| U-14 | Duplicate guard | An already-active listing gives Manage |

### Components (TestBed, zoneless)

| ID | Component | Cases |
|---|---|---|
| C-01 | `listing-card` | Renders name, provider, badge, price and pill. The whole card is one link with an accessible name |
| C-02 | `type-switch`, `category-chips` | `aria-pressed`; keyboard toggling; emits on change |
| C-03 | `marketplace.page` | Skeleton on first load; empty state (no data / no match); "Clear filters"; demo banner when `isDemo` |
| C-04 | `listing-details.page` | Plans, permissions with purpose, FAQs; focus on h1; related listings; 404 slug shows the not-found empty state |
| C-05 | `subscribe-dialog` | Step order; Next disabled until a plan is chosen; terms checkbox required, not pre-ticked; back keeps choices |
| C-06 | `subscribe-dialog` results | Success shows the active state, Open and Installed; fail shows Try again; pending shows the watching state |
| C-07 | `connect-dialog` | Scopes listed; deny gives Not connected with no banner; error gives Needs attention |
| C-08 | `quote-dialog` (Signal Forms) | Required fields; date not in the past; submit adds a "Sent" request |
| C-09 | `installed.page` | Tabs; rows per state; read-only for non-owners; empty state per tab |
| C-10 | Error handling | An API error goes to `GlobalErrorService` (banner), not a page-local panel |

### Mock API

| ID | Case |
|---|---|
| M-01 | `subscribe` then `installations()` includes the item (session state) |
| M-02 | The `?demo=fail-payment` scenario returns a failed result, with no installation created |
| M-03 | `cancel` sets `cancelAtPeriodEnd`; `resume` clears it |
| M-04 | `disconnect` sets Disconnected; the subscription is unchanged |

## 2. End-to-end tests (Playwright, mocked)

Each test seeds the session through `installApiMocks` with **owner** or **member**. Marketplace data comes from `MockMarketplaceApi` (no network). Real-API mode (M1+) adds `page.route` mocks for `/api/v1/marketplace/*`.

| ID | Scenario | Steps → expected |
|---|---|---|
| E-01 | Navigate | Sidebar → Marketplace → URL `/marketplace`, heading visible, item `aria-current` |
| E-02 | Search | Type "WhatsApp" → 1 card; clear → all |
| E-03 | Filter by category | Choose Accounting → only accounting; URL has `category=`; reload keeps it |
| E-04 | Open details | Click a card → `/marketplace/{slug}`, h1 focused, plans and permissions visible |
| E-05 | Select a plan | Owner → Subscribe → choose Pro, Annual → the total shows "incl. VAT" |
| E-06 | Simulated subscription | Accept terms → pay (demo) → success screen → "Active" |
| E-07 | Appears in Installed | `/marketplace/installed` lists it with its renewal date; the card shows the "Installed" pill |
| E-08 | Subscription-based access | A Brooch app add-on now shows as active in Working space (mock entitlement) |
| E-09 | Payment failure | `?demo=fail-payment` → failed result → Try again → success |
| E-10 | Integration failure | `?demo=integration-error` → Connect → Needs attention → Reconnect |
| E-11 | Cancel | Installed → Manage → Cancel → confirm → "Cancels on {date}" → Resume works |
| E-12 | Access restriction after expiry | `?demo=expired` → Expired pill; Open not offered; Working space card inactive |
| E-13 | Responsive | 375 px: one column, filters in a sheet, sticky call-to-action bar; 1440 px: four columns |
| E-14 | Unauthorized (member) | Member → no Subscribe, Connect or Quote buttons; the "Ask the company owner" note; Installed is read-only |
| E-15 | Request a quote | Owner → service → form → Sent → in the Requests tab |
| E-16 | RTL | `ar` → layout mirrored, Arabic copy, no truncated calls to action |
| E-17 | Visual baselines | Marketplace, details and Installed in light and dark, AR and EN |
| E-18 | Accessibility | AXE scan on the three pages and the open dialogs: 0 violations |
| E-19 | Deep link | Open `/marketplace/ai-property-assistant` directly after login → renders |
| E-20 | Unknown slug | `/marketplace/does-not-exist` → not-found empty state with "Back to Marketplace" |

## 3. Business test cases (manual / UAT on staging, M1+)

| ID | Case | Expected |
|---|---|---|
| B-01 | Owner buys an add-on with a real test card | Moyasar charge verified; add-on line on the subscription; invoice issued |
| B-02 | Renewal with an add-on | Add-on renewed with the package or on its own cycle (per decision); amounts match the frozen terms |
| B-03 | Downgrade at renewal | Old plan until the period end; new limits after |
| B-04 | Grace after a failed renewal | Access stays during grace; blocked after |
| B-05 | Refund by operator | Payment `Refunded`; access revoked; history shows the refund |
| B-06 | Partner OAuth (M3) | Consent shows the scopes; token has `tid`; a cross-tenant call is rejected |
| B-07 | Disconnect revokes | The partner's refresh token fails after disconnect |
| B-08 | Member removed | That user's partner grants are revoked |
| B-09 | Service quote reaches the provider (M2) | The provider sees the request; the interaction is recorded |

## 4. Edge cases

- Session expires mid-wizard → `/session-expired`, then back. The wizard does not double-charge (server-side idempotency).
- Two owners or tabs buy the same listing at once → one succeeds, the other gets a duplicate error and then Manage.
- The company is switched while on a details page → the store reloads for the new tenant (keyed on the tenant, like the teams `rxResource`).
- Price changed between the details page and payment → the server's frozen price wins, and the wizard shows the new total before payment.
- Listing suspended while installed → stays in Installed with the "No longer available" state; renewal is blocked.
- Very long Arabic names and descriptions → clamped with a full title attribute.
- A tenant with zero Brooch products → "Works with" recommendations fall back to popular listings.

## 5. Acceptance criteria for M0 (demo) sign-off

1. E-01…E-20 pass. Unit coverage of `marketplace-state.ts` is 100% branches, and the feature folder is at least 80%.
2. Lint, build, unit and e2e pass, with no new AXE violations and no i18n parity gaps.
3. Every screen with mock data shows the demo banner. No real company name or logo appears in the mock data.
4. No existing page's snapshot changes, except the sidebar gaining one item (approved separately).
