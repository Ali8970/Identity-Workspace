# Application inventory — Brooch Account

Angular 22.3.0, zoneless, standalone, Signal Forms, signals/resources; ngx-translate (en/ar, RTL); Tailwind. 129 source files (~22.6k lines). API base `https://stg.api.brooch.sa/api/v1` (both environments).

## Routes and features

| Route | Guard | Feature | Main API |
| --- | --- | --- | --- |
| `/login` | guestGuard | Sign in (+ login intent, returnUrl, activated/onboarded notices) | `POST /auth/login`, `GET /me`, `/me/companies` |
| `/register` | guestGuard | Register a company | `POST /tenants/register` |
| `/forgot-password` | guestGuard | Request reset link | `POST /auth/forgot-password` |
| `/reset-password` | guestGuard | Complete reset | `POST /auth/forgot-password/complete` |
| `/set-password` | guestGuard | Activation / invitation password | `POST /auth/set-password` |
| `/select-company` | tenantSelectionGuard | Company picker | `POST /auth/select-membership`, `/me/companies` |
| `/onboarding/company`, `/onboarding/package` | auth + onboardingComplete | Company profile, package choice | `GET /tenant`, `PUT /tenant/profile`, `GET /subscriptions/available-packages`, `/subscriptions/current`, `POST /subscriptions` |
| `/onboarding/payment` | auth + onboardingComplete | Card form (Moyasar tokenization) | `GET/POST /subscription-operations/{id}[/pay|/retry-payment]`, Moyasar `POST /v1/tokens` |
| `/onboarding/payment-return|processing|done|failed` | auth | Payment result | `POST …/payments/verify`, `GET …/{id}`, `…/retry-provisioning` |
| `/access-denied`, `/denied`, `/session-expired` | – / guest | Denial pages | – |
| `/` and `/applications` | auth + onboarding | App launcher | `/me` (availableApplications), `GET /applications` |
| `/members` | auth + onboarding | Members: list, filters, stats, invite wizard, edit roles, resend, remove, details | `/memberships*`, `/roles`, `/teams/tree`, `/me/access` |
| `/roles` | auth + onboarding | Roles: list, filters, stats, create wizard, permission tree, details, edit, activate/deactivate | `/roles*`, `/permissions` |
| `/teams` | auth + onboarding | Organization: tree / org chart, stats, create, details, manager, members, sub-teams, archive | `/teams*` |
| `/my-access` | auth + onboarding | Own roles, permissions, teams | `GET /me/access` |
| `/account` | auth + onboarding | Profile, companies, sessions, sign out, sign out all | `/me/companies`, `/me/sessions`, `POST /auth/logout[-all]` |

No permission-based route guards (by design — the API enforces access; the sidebar hides admin entries).

## Core

- Interceptors (outer → inner): loading, application header (`X-Brooch-Application: account`, dev-client flag on dev hosts, `withCredentials`), language (`Accept-Language`), CSRF (token from `GET /auth/csrf`, single retry on `Auth.AntiforgeryFailed`), error (normalize → `ApiErrorHandler` → global banner / navigation).
- Session: `SessionStore` (stage Unknown/Anonymous/Selection/Active, `/me` + `/me/companies`), `AuthFlowStore` (intent, picker list), cookie session `brooch_sid` on `.brooch.sa` (no token in storage).
- Error handling: one global banner; 401 → local sign-out → `/login`; `Auth.SessionExpired` → `/session-expired`; `Auth.ApplicationAccessDenied` + redirectUrl → full navigation.
- Payments: `MoyasarTokenizationService` (direct to provider, bypasses interceptors), `CheckoutStore`, `payment-redirect`.

## Roles in the product

Owner (all Account permissions through Account Super Admin), members with application roles (e.g. CRM Credit Manager), members with Account admin roles. Test accounts used: owner, owner of a second company who is a member of the first, CRM-only member.

## Statistics shown

Members (Members, Active, Suspended, Pending activation), Roles (Roles, Applications, Active, Inactive), Organization (Teams, Applications, Missing managers), My access (Roles, Permissions), Account (Companies, Sessions). See DATA_AND_CALCULATION_AUDIT.md.
