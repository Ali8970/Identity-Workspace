# Project understanding — Brooch Account and the Marketplace

Status: discovery, 2026-12-09. Nothing here is implemented.

Every statement carries one of three tags:

- **[code]**: verified in source code (path given).
- **[doc]**: stated in project documentation, not re-verified in code.
- **[assumption]**: inferred; needs confirmation.

---

## 1. What the project is

Brooch is a Saudi real-estate software group ("العقار صار أسهل"). It sells a family of real-estate operating systems to companies (tenants). **Brooch Account** (this repo, `Brooch-Identity`) is the hub every user passes through. Account is not itself a real-estate product. Its jobs **[doc]** (`docs/UX-PRINCIPLES.md`):

1. Sign in and recover access (SSO for all Brooch apps).
2. Pick a company (one user can belong to several tenants).
3. Activate and renew the company's subscription (owners).
4. Open a Brooch app (the Working space launcher).
5. Manage members, roles and the organisation structure (admins).

**The business problem it solves:** one identity, one subscription and one admin console across several separate real-estate apps, so a company does not manage users and billing in each app separately.

## 2. Products (workspaces)

The launcher shows six fixed product cards plus Administration **[code]** (`src/app/features/workspace/pages/applications/application-catalogue.ts`):

| Code | Arabic name (ar.json) | Registry key(s) | Purpose [assumption from names] |
|---|---|---|---|
| RE LOS | إدارة العرض والنشر العقاري | `listing`, `listings` | Listing and advertising of properties |
| RE AOS | إدارة الأصول العقارية | n/a | Asset management |
| RE MOS | إدارة الأملاك العقارية | `landlord` | Property and lease management (Landlord app) |
| RE SOS | (sales) | `crm` | CRM / sales |
| RE DOS | إدارة التطوير العقاري | `developer_portal` | Real-estate development (Developer Portal) |
| RE IOS | إدارة الاستثمار العقاري | n/a | Investment management |
| Administration | n/a | `administration` | Brooch internal platform admin; shown only when `/me` returns it |

- A card is **active** when `/me.availableApplications` contains a matching key. It is **launchable** when the URL is an absolute http(s) address **[code]**.
- Opening a card is a full-page navigation to the registry URL, with no select-application API **[code]** (`features/workspace/services/applications.service.ts`, `.cursor/rules/identity-domain.mdc`).
- Sibling repos exist for LandLord, brooch-crm, Developer-Portal, Adminstration, listing-client and website **[code: folders in `D:\Project\Brooch`]**.

## 3. Users and roles

| Persona | How it is identified | What they can do in Account |
|---|---|---|
| **Company owner** | `CurrentTenantDto.isOwner` on `GET /me` **[code]** (`src/app/models/auth.model.ts`) | Everything. Buys and renews the subscription |
| **Admin** (permission-based) | Effective permission keys on `/me.permissions` **[code]** | Members (`memberships.read/…`), roles (`identity.roles.read/manage`), teams, subscription (`subscription.subscriptions.read/manage`) |
| **Member** | Active membership | Working space, My access, Account page |
| **Brooch operator** | Administration app | Manages packages, service providers, tenants (outside this SPA) |

Rules:

- Permissions gate **buttons and nav links, never routes**. A backend 403 is the truth **[code+doc]** (`identity-domain.mdc`, `shell-layout.ts` nav building).
- The sidebar's admin group only lists the pages the user can read **[code]** (`src/app/shared/layouts/shell-layout.ts:169`).

## 4. Navigation

Shell routes **[code]** (`src/app/app.routes.ts`): `/` and `/applications` (Working space), `/members`, `/roles`, `/teams`, `/my-access`, `/subscription`, `/subscription/packages`, `/account`.

The sidebar has two groups **[code]**:

- **عملك (Your work):** مساحات العمل (`/applications`), صلاحيتي (`/my-access`), الحساب (`/account`).
- **الإدارة (Administration):** الأعضاء, الأدوار, الهيكل التنظيمي, الاشتراك. Each item is shown only with the read permission.

Outside the shell: login, register, password flows, select-company, onboarding (company, package, payment), and the payment result pages.

## 5. Authentication and authorization

All **[code+doc]** (`.cursor/rules/identity-domain.mdc`, `src/app/core/auth`, `src/app/core/interceptors`):

- **Session:** HttpOnly cookie `brooch_sid` on `.brooch.sa`. The SPA never reads it. There is no JWT in the browser.
- **Request headers:** CSRF via `GET /auth/csrf` → `X-XSRF-TOKEN` on unsafe calls. `X-Brooch-Application: account` and `Accept-Language` on every call.
- **Cross-app SSO:** sibling apps hand off with an opaque `?intentId=`. After login, Account follows a backend `redirectUrl` or the registry `baseUrl` only.
- **Login decision tree:** tenant selection → redirect → stay in Account.
- **Backend:**
  - The application registry is `ApplicationDefinition` (key, names, icon, status Draft/Active/Disabled/Retired, trusted origins per environment and client mode) **[code]** (`backend/api-v2/src/Modules/Identity/Brooch.Identity.Domain/Aggregates/Applications/ApplicationDefinition.cs`).
  - It is **first-party only**: no publisher, no app type, no OAuth client data.
- **There is no OAuth 2.0 / OpenID Connect authorization server** in the backend: no OpenIddict, no client registration, no `/connect/authorize` **[code: grep across `backend/api-v2/src`]**.

## 6. Subscription, entitlement and payment

**Model [code]** (`src/app/models/subscription.model.ts`, `backend/api-v2/src/Modules/Package`, `…/Subscription`):

- **One package subscription per tenant.** A package is a set of **feature lines**:
  - `FeatureType` is `Application` (grants an app) or `Quantity` (seats, roles…).
  - `FeatureAvailability` is `Mandatory`, `Sellable`, `Internal` or `Retired`.
  - Each feature carries an `applicationKey`.
- **Pricing:** priced per feature per month, then term months, minus the package discount. VAT is included and the server computes it (`priceExcludingVat`, `vatAmount`).
- **Package attributes:** packages can be `Public` or `Private` (a private package can be suggested to one company: `isRecommended`, `isPrivate`). They have a trial (`isTrialAvailable`, `isFreeTrial`) and a per-tenant verdict (`isAvailable`, `disabledReason`).
- **Purchase, renewal and package change (one flow):**
  1. `POST /subscriptions { packageId }`. The response's `requiresPayment` decides free vs paid.
  2. Moyasar tokenization from the browser (`save_only: true`, bare `HttpBackend`).
  3. `POST /subscription-operations/{id}/pay { token }`.
  4. Provider redirect, then `POST …/payments/verify { providerPaymentId }`.
  5. `GET /subscription-operations/{id}` polling while the operation is settling.
  6. Retry payment and retry provisioning exist.
- **Never sent by the SPA:** price, amount, currency or status.
- **Entitlement:** `EntitlementSnapshot` (state Unmanaged/Entitled/Trial/Grace/Blocked, `IncludedApplications`, `Limits`, `Features`, grace and override dates). `ApplicationAccessDenial(appKey)` blocks apps the tenant is not entitled to **[code]** (`…/Identity/…/ModuleIntegrations/ISubscriptionProvider.cs`).
- **Gaps [code: absence verified in the SPA API list and DTOs]:**
  - No buying of a single add-on outside a package change.
  - No cancel endpoint and no refund flow. `Refunded` exists only as a payment state.
  - No list of past subscriptions or invoices (`docs/ACCOUNT_USED_APIS.md` says there is no `GET /subscriptions`).
  - No split payments or partner payouts.

**Payment provider:** Moyasar **[code]** (`backend/api-v2/src/Modules/Payment/…/Providers/Moyasar`). Moyasar publicly offers split payments, sub-merchants and payouts for platforms **[research]**. Brooch does not use them today **[code]**.

## 7. Existing marketplace-like capability: Service Providers

**[code]** (`backend/api-v2/src/Modules/ServiceProviders`):

- **Data:** a `ServiceProvider` aggregate (company name, contacts, status Draft/Active/Inactive/Suspended, `IsPublished`, logo, up to 5 images, up to 20 offered services, up to 13 coverage areas, up to 5 phones, social links).
- **Management:** in Administration (`/api/v1/administration/service-providers`, `/services`, with stats).
- **Browsing:** from the Landlord app (`/api/v1/landlord/service-providers`). The LandLord repo has a `features/service-requests` folder that uses it.
- **Tracking:** interactions are recorded as `Viewed`, `Contacted` and `ReferralOpened`, which is a **referral directory**. No booking and no payment go through Brooch.

This is the foundation for the Marketplace's **Services** listing type.

## 8. Technology and standards

**[code]** (`package.json`, `AGENTS.md`, `.cursor/rules/*`, memory of user decisions):

- **Framework:** Angular 22.0.8 SPA, no SSR, zoneless, standalone, OnPush by default, signals, `computed` and `linkedSignal`, Signal Forms, `httpResource` for reads.
- **Styling and i18n:** Tailwind CSS v4 only (one entry file), with no UI library. ngx-translate AR/EN with RTL, using logical CSS.
- **Code rules:** `inject()` only, `input()`/`output()`, native control flow, no `ngClass`/`ngStyle`.
- **Loading states:** three layers: global bar, per-page skeleton (`<page>.skeleton.ts`), and blocking overlay. HTTP errors go to the global banner only.
- **Tests:** Vitest (`ng test`) and Playwright (`e2e/`, with `installApiMocks` route mocks and visual snapshots). ESLint, Prettier and husky.
- **Shared UI:** page-header, list-filter-bar, list-stats, metric-card, empty-state, skeleton, busy-overlay, confirm-dialog, focus-trap, disclosure, multi-select, panel-section, toast, global-error-banner.
- **Existing patterns to reuse:** feature folders under `src/app/features/*` with `pages/`, `services/`, `models/`; `*Api` services in `src/app/core/api`.

## 9. How the Marketplace fits

- **Placement (decided):** a sidebar item **"السوق / Marketplace"** in the "عملك" group, directly under مساحات العمل, at `/marketplace`.
- **Mental model:** Working space = *what my company has*. Marketplace = *what my company can add*. The Subscription page = *what my company pays*.
- **Same visual language:** the launcher card style (Brooch wordmark marks, accent stripe, light and dark), page-header, chips and the three loading layers.
- **Authorization:** everyone can browse. Only the **owner** (`isOwner`) sees Subscribe, Install and Request buttons (decided). The backend must also enforce owner-only.
- **What can be reused as is:** owner flag, entitlement hook, Moyasar checkout, the ServiceProviders data, and the launcher's card styling.
- **What must be built:** marketplace catalogue, add-on purchase, installations and connections, an OIDC provider for partner apps, partner registry, payouts, reviews.
