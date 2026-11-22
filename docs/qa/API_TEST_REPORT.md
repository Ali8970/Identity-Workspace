# API test report — Brooch Account (staging)

All calls observed through the real UI (Playwright network capture) unless noted. Base `https://stg.api.brooch.sa/api/v1`. Auth: `brooch_sid` cookie, `X-XSRF-TOKEN` on writes, `X-Brooch-Application: account`.

| Endpoint | Method | Tested responses | Result |
| --- | --- | --- | --- |
| /auth/csrf | GET | 200 | PASS |
| /auth/login | POST | 200 (single app → redirectUrl CRM; 2 companies → requiresTenantSelection; onboarding owner), 401 `Identity.InvalidCredentials` | PASS (see O-2: `hasActiveSubscription: true` for an onboarding company) |
| /auth/select-membership | POST | 200 with redirectUrl | PASS |
| /auth/set-password | POST | 200; 400 Validation (weak, too long, empty GUID); 400 `Identity.Activation.LinkInvalid` (bad / reused link) | PASS except 16-char cap (#3109) |
| /auth/forgot-password | POST | 200 for unknown and known email (same message) | PASS |
| /auth/forgot-password/complete | POST | 200 (real link); 400 `FORGOT_PASSWORD_LINK_EXPIRED` (bogus token) | PASS |
| /auth/logout | POST | 200; 401 right after onboarding (session already ended — swallowed) | PASS |
| /auth/logout-all | POST | 200, other sessions → 401 | PASS |
| /me, /me/companies, /me/access, /me/sessions | GET | 200; 401 when signed out | PASS except /me/sessions lists dead sessions (#3114) |
| /tenants/register | POST | 201; 400 `CompanyName.TooLong` | PASS (FE display #3106) |
| /tenant, /tenant/profile | GET, PUT | 200 | PASS |
| /subscriptions/available-packages, /subscriptions/current | GET | 200 | PASS |
| /subscriptions | POST | 200 free (requiresPayment false) and paid (PendingPayment + Moyasar config) | PASS |
| /subscription-operations/{id} | GET | 200; 401 after activation | PASS (FE handling #3112) |
| …/retry-payment, …/pay, …/payments/verify | POST | 200; /pay 422 (expired card) | PASS (FE display #3111) |
| Moyasar /v1/tokens | POST | 201; 400 `errors.number` | PASS (FE display #3111) |
| /memberships | GET (±status), POST, DELETE | 200; 201 new + existing user; 409 duplicate; 403 limited member | PASS (FE display #3117, stats #3116) |
| /memberships/{id}/roles | PUT | 200 | PASS |
| /memberships/{id}/resend-activation | POST | 200 `reusedExistingToken: true` | PASS |
| /roles | GET, POST | 200; 201; 409 `Role.CodeAlreadyExists`; 403 | PASS |
| /roles/{id} | PUT (activate/deactivate) | 200 | PASS |
| /permissions | GET | 200 (185 keys) | PASS |
| /teams/tree, /teams/missing-manager | GET | 200; 403 | PASS |
| /teams | POST | 201 | PASS |
| /teams/{id}/manager | PUT | 200 — then the caller's session is revoked when they are the incoming/outgoing manager | FAIL (#3118) |
| /teams/{id}/members | POST | succeeded through the UI (owner stayed signed in) | PASS |

## Failure handling (front end)

| Scenario | Result |
| --- | --- |
| 400 validation on public forms | Banner shows server text (raw keys for register — #3106; rules list — #3110) |
| 401 on public login | Banner, stays on page — PASS |
| 401 on an authenticated call | Local sign-out → /login, no message (#3112, #3118 consequences) |
| 403 on admin lists | Banner + frozen skeleton (#3115) |
| 409 duplicate | Banner over dialog (#3117) |
| 422 provider refusal | Generic banner (#3111) |
| Simulated 500 and offline on list pages | Frozen skeleton (#3115) |
| Rate limit (429), timeout, malformed JSON | NOT TESTED against staging (not safe to provoke); code reviewed: `retryAfterSeconds` handled, login button disabled during retry window |

46 routes are defined in `src/app/constants/api-routes.ts`; 35 were exercised. Not exercised (11): `/auth/login-intent`, `/me/profile`, `/me/sessions/{ref}` (end one session), `/memberships/ddl`, `/roles/ddl`, `/roles/{id}/permissions`, `/roles/{id}/memberships`, `/subscription-operations/{id}/retry-provisioning`, `/teams/{id}` (edit), `/teams/{id}/memberships/ddl`, `/teams/{id}/members/{membershipId}` (remove from team). `/applications` was read directly (200), not through a page.
