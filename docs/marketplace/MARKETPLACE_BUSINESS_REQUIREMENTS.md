# Marketplace business requirements

Status: proposal, 2026-12-09.

Decided by the product owner:

- A sidebar item under عملك at `/marketplace`.
- The full ecosystem (Brooch add-ons, third-party paid apps, services) in the first release.
- **Owner-only** buying.

## 1. Vision

> **Brooch Marketplace** is where a real-estate company finds, buys and connects everything that runs its business on top of Brooch. That means Brooch's own add-ons, trusted partner software, and vetted real-estate service providers, with one identity, one invoice and one place to manage them.

**Goals:**

1. **Customer value:** solve real operational jobs (e-invoicing, WhatsApp communication, e-signature, valuation, short-term rental) without leaving Brooch.
2. **Retention:** every installed add-on or integration raises switching cost.
3. **Recurring revenue:** add-on subscriptions, and revenue share on partner apps Brooch bills.
4. **Ecosystem:** third parties sell through Brooch, and services reach Brooch's tenant base.
5. **Expansion:** move tenants toward more Brooch products ("works with" suggestions).

**Success metrics (proposed):**

- Marketplace visits per active tenant per month.
- Detail → install conversion.
- Add-on monthly recurring revenue (MRR).
- Partner gross merchandise value (GMV) and Brooch take.
- Service quote requests and how many are answered.
- Retention gap for tenants with 2 or more installs versus none.

## 2. Target users and roles

| Role | Identity | Marketplace rights |
|---|---|---|
| **Company owner** | `/me.currentTenant.isOwner = true` | Browse; subscribe, upgrade, downgrade, cancel; install, connect, disconnect; request quotes; see Installed |
| **Admin / member** | Any active membership | Browse, see details, see Installed (read-only). Calls to action are replaced by "Ask the company owner" |
| **Partner (software vendor)** | Partner account (new, M5) | Submit listings, pricing and scopes; see installs and revenue |
| **Service provider** | Existing `ServiceProvider` record | Receive and answer quote requests (M2) |
| **Brooch operator** | Administration app | Curate the catalogue, verify partners, review apps, set fees, handle refunds |

**Rules:**

- The backend must enforce owner-only. The UI gate is a convenience, following the project rule that "the backend 403 is the truth".
- The Marketplace route itself is never permission-guarded: everyone can browse.

## 3. Listing types and business models

| Type | Example listings | Call to action | Who bills | Brooch revenue |
|---|---|---|---|---|
| **Brooch app / add-on** | RE IOS, AI Property Assistant, Advanced Reports, extra seats | Subscribe / Start trial | Brooch, through the existing subscription invoice and Moyasar | 100% |
| **Partner app (Brooch-billed)** | e-signature, WhatsApp messaging, accounting / ZATCA e-invoicing | Subscribe, then Connect | Brooch | Revenue share (recommended 10–15%) |
| **Partner app (listing-only, "bring your own licence")** | payment gateway, marketing automation | Connect (the partner bills directly) | Partner | 0% (ecosystem value) |
| **Service** | valuation, inspection, photography / 360° tours, cleaning, maintenance, legal, daily-rental management | Request a quote | Provider, off-platform at first | None in the first release. Lead fee or commission later |

**Monetisation options compared:**

| Strategy | Pros | Cons | Use for |
|---|---|---|---|
| Monthly subscription | Predictable MRR, low entry price | Higher churn | Add-ons, partner apps |
| Annual subscription | Cash up front, lower churn | Higher commitment; refund questions | Add-ons (a discount for annual) |
| One-time purchase | Simple | No recurring revenue | Setup packages, data imports |
| Usage-based | Fair, scales with value | Needs metering; bill shock | WhatsApp messages, AI credits (later) |
| Commission on transactions | Aligned to outcome | Needs payment flow through Brooch, plus disputes | Services (M2+) |
| Revenue share with partners | Scales supply | Needs payouts, KYC, accounting | Brooch-billed partner apps |
| Free and premium plans | Lowers the barrier | Free users cost money to support | Integrations |
| Freemium integrations | Drives installs and retention | No direct revenue | Listing-only partner apps |

**Recommended mix:**

- Monthly and annual subscriptions for add-ons.
- Revenue share for Brooch-billed partner apps.
- Free listing-only integrations.
- Services start as free referrals, then move to a lead fee or commission.
- Usage-based pricing is deferred until metering exists.

**Integration depth (not everything needs deep integration):**

| Level | Meaning | Example |
|---|---|---|
| **L0 Referral** | Brooch shows the listing and hands the user to the provider (contact, quote, external link). No data exchange | Cleaning service |
| **L1 Launch (SSO)** | The partner app recognises the Brooch user through OpenID Connect sign-in; no data access | A standalone analytics tool |
| **L2 API connection (OAuth consent)** | The partner reads or writes Brooch data within approved scopes | E-signature on lease contracts |
| **L3 Outbound connection** | Brooch's backend calls the partner's API with the tenant's credentials (OAuth client or API key), plus webhooks | WhatsApp, ZATCA e-invoicing |
| **L4 Embedded** | The partner UI appears inside a Brooch app | Later |

## 4. Functional requirements

IDs: **FR-D** discovery, **FR-P** purchase, **FR-I** integration, **FR-S** services, **FR-M** manage, **FR-X** partner/admin.

### Discovery
- **FR-D1:** a Marketplace page at `/marketplace` lists published listings (cards), with a featured row.
- **FR-D2:** free-text search over name, short description, provider and category (AR and EN).
- **FR-D3:**
  - Filters: type (All, Brooch, Integrations, Services), category, price model (Free, Free trial, Paid, Quote), "works with" (RE MOS/SOS/LOS/AOS/DOS/IOS).
  - Sort: popular, newest, name.
  - Filters are reflected in the URL.
- **FR-D4:** cards show the logo, name, provider and badge (By Brooch / Verified partner), a one-line value, the price summary, "works with" chips, and an installed state.
- **FR-D5:** empty, loading (skeleton) and error (global banner) states follow the project's patterns.
- **FR-D6:** the "Demo data" banner is shown whenever data comes from mocks.

### Details
- **FR-D7:** `/marketplace/:slug` shows:
  - Overview, the problem it solves, features, how it works, screenshots.
  - Plans, provider, "works with", **required permissions with a purpose**, integration level and requirements.
  - FAQs, related listings, and a rating labelled demo until reviews are real.
- **FR-D8:** the primary call to action depends on type and state: Subscribe / Start trial / Connect / Request a quote / Open / Manage. Non-owners see "Ask the company owner".

### Purchase (owner)
- **FR-P1:** choose a plan and billing period, and see the VAT-inclusive total. The server's price is shown, never computed.
- **FR-P2:** accept the terms and, for partner apps, the data permissions.
- **FR-P3:** pay through the existing Moyasar checkout (real in M1) or a simulated checkout (demo).
- **FR-P4:** on success the item is "Active", appears in Installed, and, if it is an app, appears in Working space.
- **FR-P5:** upgrade, downgrade, cancel at period end, and resume before the end.
- **FR-P6:** buying the same listing twice is blocked. "Manage" is shown instead.

### Integration (owner)
- **FR-I1:** review the scopes, then go to OAuth consent (or enter an API key for L3 where the partner has no OAuth), then return.
- **FR-I2:** connection states: Not connected, Connecting, Connected, Needs attention (expired or revoked), Error, Disconnected.
- **FR-I3:** configuration step (e.g. choose the sender number or the default branch).
- **FR-I4:** disconnect revokes tokens. Reconnect.

### Services
- **FR-S1:** a quote request form (service, property or location, preferred date, notes, contact person). It uses Signal Forms.
- **FR-S2:** request states: Sent, Viewed by provider, Quoted, Accepted, Declined, Completed, Cancelled.
- **FR-S3:** the provider's coverage areas filter which providers can be requested.

### Manage
- **FR-M1:** `/marketplace/installed` has tabs for Subscriptions, Connections and Service requests, each showing state, next renewal and actions.
- **FR-M2:** billing history and invoices stay on `/subscription`. Installed links there.

### Partner and admin (later phases)
- **FR-X1:** partner registration and verification (commercial register, VAT number, FAL licence where relevant).
- **FR-X2:** listing submission (content, pricing, scopes, redirect URIs, support contacts), then review, then publish or unpublish.
- **FR-X3:** partner analytics (views, installs, revenue) and payouts.
- **FR-X4:** operator curation (featured, categories, suspend).

## 5. Non-functional requirements

- **Security:**
  - No partner ever receives a Brooch session cookie or a first-party token.
  - Partner access is OAuth only, scoped, tenant-bound and revocable.
  - Outbound credentials are encrypted server-side.
  - Webhooks are signed (HMAC) and replay-protected.
- **Privacy:** permissions shown before consent, data shared per scope, an audit log of installs and connections.
- **Payments:** no card data on a Brooch origin. The server is the price authority, plus VAT and ZATCA-compliant invoices.
- **Accessibility:** WCAG AA and AXE clean; keyboard-operable filters and wizard.
- **i18n:** full AR/EN parity, RTL, and Arabic as the primary copy.
- **Performance:** a lazy-loaded feature route, the page's skeleton within 150 ms, and client-side filtering for up to about 200 listings, with server paging above that.
- **Reliability:** idempotent purchase calls, and resuming from server state (as onboarding already does).
- **Honesty:** mock or demo data is always labelled. No fictional provider is presented as real.

## 6. Business scenarios and acceptance criteria

Format: Given / When / Then. "Owner" = `isOwner`.

### Discovery and details
1. **Browse:** *Given* any member, *when* they open `/marketplace`, *then* the featured row and all published listings render, and the sidebar item is active.
2. **Search:** *Given* listings, *when* the user types "واتساب", *then* only the matching listings show, and an empty state offers "Clear search" when there is no match.
3. **Filter:** *When* the user selects type Integrations and category Communication, *then* only matching cards show, and the URL contains the filters (shareable, survives refresh).
4. **Details:** *When* a card is opened, *then* `/marketplace/{slug}` shows the plans, provider, permissions and works-with, and the focus moves to the heading.
5. **Non-owner call to action:** *Given* a non-owner, *when* they view any listing, *then* there is no buy, connect or quote button, and a note reads "Only the company owner can add this."

### Purchase
6. **Subscribe (free trial):** *Given* the owner and an add-on with a trial, *when* they start the trial, *then* the state is Trial with an end date, and it appears in Installed.
7. **Subscribe (paid):** *Given* the owner, *when* they choose a plan, accept the terms and pay successfully, *then* the state is Active, the next renewal date shows, and an app add-on appears in Working space.
8. **Payment failed:** *When* the provider declines, *then* the state stays Pending payment with "Try again" (as `canRetryPayment` works today), and no access is granted.
9. **Payment pending:** *When* verification is still settling, *then* the result screen watches and is never a dead end (the existing result-screen rules).
10. **Duplicate:** *Given* an active subscription to X, *when* the owner opens X, *then* the call to action is "Manage", not "Subscribe". The backend rejects a duplicate purchase.
11. **Upgrade:** *When* the owner moves to a higher plan, *then* the change is immediate, the prorated charge is shown by the server and paid, and the new limits apply.
12. **Downgrade:** *When* the owner picks a lower plan, *then* it takes effect at the next renewal, and Installed shows "Changes to Basic on {date}".
13. **Cancel:** *When* the owner cancels, *then* access continues until the period ends, the state is "Cancels on {date}", and Resume is offered.
14. **Expired or after cancel:** *Given* the period has ended, *then* the state is Expired, the app is removed from Working space, partner tokens are revoked, and the data-retention notice is shown.
15. **Renewal failed:** *Given* renewal payment fails, *then* the state is Grace (it maps to the existing `Grace` entitlement state) with a deadline and "Update payment". After grace, it becomes Expired.
16. **Refund (operator only):** *Given* an approved refund, *then* the payment state is `Refunded`, access ends, and the owner sees it in history.

### Integration
17. **Connect:** *When* the owner connects a partner app, *then* the consent screen lists the scopes and purposes. On approval the state is Connected and the configuration step opens.
18. **Consent denied:** *When* the owner cancels consent, *then* the state is Not connected, with no error banner.
19. **Integration failure:** *When* the partner's token is revoked or expired, *then* the state is "Needs attention" with Reconnect.
20. **Disconnect:** *When* the owner disconnects, *then* tokens are revoked and the state is Disconnected. The subscription (if any) is unaffected, and a warning is shown.

### Services
21. **Quote request:** *When* the owner submits a valid request, *then* it appears in Installed → Service requests as "Sent", and the provider interaction is recorded (`Contacted`).
22. **Out of coverage:** *Given* the property city is not in the provider's coverage, *then* the provider is not offered.

## 7. Gaps in today's backend (must be closed outside the demo)

| Gap | Needed for | Phase |
|---|---|---|
| Buying an add-on without a full package change; add-on lines on the subscription | FR-P1–P6 | M1 |
| Cancel at period end, resume, downgrade at renewal, proration | FR-P5, scenarios 11–14 | M1 |
| Subscription history and invoices endpoint | FR-M2 | M1 |
| Marketplace catalogue (listings, categories, plans, media) | FR-D* | M1 |
| Quote requests on the ServiceProviders module (currently referral only) | FR-S* | M2 |
| OAuth 2.0 / OpenID Connect provider, partner client registry, consent, revocation | FR-I*, L1–L2 | M3 |
| Outbound connection vault plus signed webhooks | L3 | M3 |
| Partner accounts, split payments and payouts (Moyasar platform features to confirm) | Brooch-billed partner apps | M4 |
| Partner submission, review and analytics portal | FR-X* | M5 |
| Reviews (verified installs) | Ratings | Later |
