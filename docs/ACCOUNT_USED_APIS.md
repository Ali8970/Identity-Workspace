# Account SPA — APIs this app actually calls

Scope: the Brooch **Account** frontend only (`Brooch-Identity`). Paths are relative to `/api/v1`.

This file is the keep-list. An endpoint that is **not** in the "Called" tables below is not used by this app. CRM, Administration, and other products are separate apps and are **not** covered here.

Counted from production code (services wired to screens), not from tests and not from route constants that nothing calls.

**47 called operations.** 9 operations exist in the client and are never called (see the last section).

## Keep even though this app does not call it

| Method | Path | Why |
| --- | --- | --- |
| POST | `/auth/login-intent` | `AuthApi.createLoginIntent` is never called. Sibling apps create the intent and send this app `?intentId=`. Login and company selection then send that id on `POST /auth/login` and `POST /auth/select-membership`. Removing this endpoint breaks sign-in from other Brooch apps. |

## Request rules every called endpoint relies on

- Cookie session `brooch_sid`. The SPA never reads the cookie.
- `X-Brooch-Application: account` on every `/api/` call.
- `Accept-Language` on every call.
- `X-XSRF-TOKEN` on unsafe calls. Exempt: `POST /auth/login`, `POST /auth/set-password`, `POST /auth/forgot-password`, `POST /auth/forgot-password/complete`, `POST /auth/login-intent`, `GET /auth/csrf`, `POST /tenants/register`.
- `GET /auth/csrf` returns a raw `{ token }`. Every other call uses the `{ data }` envelope.
- This app never calls `/payments/*`. Card data goes to the provider URL returned in `paymentConfiguration.tokenizationUrl` (`save_only: true`). That URL is not a Brooch route.
- Company scope comes from the session. These routes do not take a tenant id in the path.

---

## Auth

| Method | Path | Body | Used by |
| --- | --- | --- | --- |
| GET | `/auth/csrf` | — | Before unsafe writes |
| POST | `/auth/login` | `{ email, password, intentId? }` | Login |
| POST | `/auth/select-membership` | `{ tenantMembershipId, intentId? }` | Company picker |
| POST | `/auth/set-password` | `{ userId, code, password, confirmPassword }` | Activation link |
| POST | `/auth/forgot-password` | `{ email }` | Forgot password |
| POST | `/auth/forgot-password/complete` | `{ userId, token, newPassword, confirmPassword }` | Reset link |
| POST | `/auth/logout` | `{}` | Sign out this device (account page, company picker, payment re-auth) |
| POST | `/auth/logout-all` | `{}` | Sign out every device (account page and the shell) |
| POST | `/tenants/register` | `{ arabicCompanyName, englishCompanyName, managerEmail, firstName, lastName }` | Register. No password. |

`intentId` is sent only when the page was opened with `?intentId=`.

## Session (`/me`)

Called on every authenticated bootstrap: `GET /me`, then `GET /me/companies`.

| Method | Path | Query / body | Used by |
| --- | --- | --- | --- |
| GET | `/me` | — | Session, permissions, application launcher. There is no separate permissions-for-me route. |
| GET | `/me/companies` | none sent | Bootstrap, account page, company switcher. The client can send `includeUnavailable` but never does. The server default (include unavailable rows) is what the UI uses. |
| GET | `/me/access` | — | My access page, and the role-grant check |
| GET | `/me/sessions` | — | Account page |
| DELETE | `/me/sessions/{sessionRef}` | — | End one device. `sessionRef` is the opaque value from the list, not the session id. |

## Members

| Method | Path | Query / body | Used by |
| --- | --- | --- | --- |
| GET | `/memberships` | `status` optional: `Active`, `Suspended`, `Removed`. Omitted when the filter is "all". | Members list. Search and role filters run in the browser. `search` is never sent. |
| POST | `/memberships` | `{ email, arabicName, englishName, roleIds, teamIds }` | Invite member. `roleIds` has at least one id. Names are `null` when blank. |
| GET | `/memberships/{tenantMembershipId}/roles` | — | Member details |
| PUT | `/memberships/{tenantMembershipId}/roles` | `{ roleIds }` | Replace the member's whole role set |
| POST | `/memberships/{tenantMembershipId}/resend-activation` | `{}` | Resend activation |
| DELETE | `/memberships/{tenantMembershipId}` | — | Remove member |

Also called with no query from the roles page and the teams page (`GET /memberships`).

## Roles and permissions

Activate and deactivate are `PUT /roles/{roleId}` with `isActive`. There is no separate activate route.

| Method | Path | Query / body | Used by |
| --- | --- | --- | --- |
| GET | `/roles` | `applicationKey` optional | Roles page (no query). Team manager picker for an application team (`applicationKey` set). |
| POST | `/roles` | `{ applicationKey, code, nameAr, nameEn, description, permissionKeys }` | Create role |
| PUT | `/roles/{roleId}` | `{ nameAr, nameEn, description, isActive }` | Edit role, activate, deactivate |
| GET | `/roles/{roleId}/permissions` | — | Role form |
| PUT | `/roles/{roleId}/permissions` | `{ permissionKeys }` | Save permissions. Separate from the metadata PUT. |
| GET | `/roles/{roleId}/memberships` | — | Role details, and the application-owner list when assigning a team manager |
| GET | `/permissions` | none sent | Permission catalogue for the role form. `applicationKey` is never sent. |

## Company (onboarding)

| Method | Path | Body | Used by |
| --- | --- | --- | --- |
| GET | `/tenant` | — | Onboarding company step. `tenantId` may arrive as a string or as `{ value }`. |
| PUT | `/tenant/profile` | `{ companyNameAr, companyNameEn }` | Save company names. Empty fields are sent as `null`. `phone` is not sent. |

## Subscriptions and payment

`POST /subscriptions` is the only free-vs-paid decision. The app reads `requiresPayment` from that response. It never sends amount, currency, price, or status.

| Method | Path | Body | Used by |
| --- | --- | --- | --- |
| GET | `/subscriptions/available-packages` | — | Onboarding package step and Subscription → change package |
| GET | `/subscriptions/current` | — | Onboarding resume and the Subscription page |
| GET | `/subscriptions/renewal-preview` | — | Subscription page (`canRenew`, `blockedReason`) |
| POST | `/subscriptions` | `{ packageId }` | Start a purchase, renew the current package, or change package |
| GET | `/subscription-operations/{operationId}` | — | Payment screen and result screens. Polled in the background after the first read. |
| POST | `/subscription-operations/{operationId}/pay` | `{ token }` | Charge with the provider token |
| POST | `/subscription-operations/{operationId}/payments/verify` | `{ providerPaymentId }` | After the provider redirect. The app reads only `id` from the return URL. |
| POST | `/subscription-operations/{operationId}/retry-payment` | `{}` | Try the card again |
| POST | `/subscription-operations/{operationId}/retry-provisioning` | `{}` | Resume setup after a paid purchase that did not finish provisioning |

There is no `GET /subscriptions` and no `GET /subscription`.

## Teams

| Method | Path | Query / body | Used by |
| --- | --- | --- | --- |
| GET | `/teams/tree` | — | Teams page, and the invite-member team list |
| GET | `/teams` | `applicationKey` | Load a team's description before edit |
| GET | `/teams` | `tenantMembershipId` | Teams shown on a member |
| POST | `/teams` | `{ name, description, parentTeamId, managerTenantMembershipId }` | Create. Manager is sent as `null` (assigned afterwards). |
| PUT | `/teams/{teamId}` | `{ name, description, parentTeamId }` | Edit |
| DELETE | `/teams/{teamId}` | — | Archive |
| PUT | `/teams/{teamId}/manager` | `{ managerTenantMembershipId }` | Assign or clear the manager (`null` clears it) |
| GET | `/teams/{teamId}/memberships/ddl` | — | Add-member dropdown |
| POST | `/teams/{teamId}/members` | `{ tenantMembershipId }` | Add a member |
| DELETE | `/teams/{teamId}/members/{tenantMembershipId}` | — | Remove a member |

---

## Not called by this app

Safe to remove **for the Account SPA**. Do not remove `POST /auth/login-intent` (see the keep table).

| Method | Path | Where it still sits in the client |
| --- | --- | --- |
| GET | `/me/profile` | `MeApi.profile` — no caller. The account page reads the name from `GET /me`. |
| PUT | `/me/profile` | `MeApi.updateProfile` — no caller. There is no profile edit screen. |
| GET | `/memberships/{tenantMembershipId}` | `MembersApi.get` — no caller. The list row is enough. `DELETE` on this path **is** used. |
| GET | `/memberships/ddl` | Route constant only. No service method. |
| GET | `/roles/{roleId}` | `RolesApi.get` — no caller. The list already returns the role. `PUT` on this path **is** used. |
| GET | `/roles/ddl` | Route constant only. No service method. |
| GET | `/applications` | Route constant only. The launcher uses `availableApplications` on `GET /me`. |
| GET | `/teams/missing-manager` | `TeamsApi.missingManager` — no caller. The tree flag `isMissingManager` is used instead. |

Query parameters this app never sends (the endpoints above that accept them are still required):

| Endpoint | Unused query |
| --- | --- |
| `GET /me/companies` | `includeUnavailable` |
| `GET /memberships` | `search` |
| `GET /permissions` | `applicationKey` |
