# Final deep security audit — Brooch Account

**Date:** 21 Nov 2026 · **Code:** branch `stg` @ `d37131a` · **Scope:** the Account SPA source,
its build output and dependencies, plus passive response-header checks of the staging hosts
(`stg.account.brooch.sa`, `stg.api.brooch.sa`). No active testing of any server; production was
not contacted. Secret values are never reproduced here.

**Result: PASS WITH WARNINGS.** No Critical or High vulnerability was confirmed. One Medium gap
(hosting CSP, SEC-01) matters because the payment page collects raw card data; the rest are Low
hardening items and backend/infrastructure items. Open security-relevant bugs from 20 Nov remain:
ACC-005 (#3109), ACC-010 (#3114), ACC-014 (#3118), and the release blocker O-7. This is not a
statement that the application is secure — see §10 for what could not be verified.

## 1. Authentication and session

| Check | Result | Evidence |
| --- | --- | --- |
| Token storage | **PASS** — session is a server cookie; no token, JWT or password in web storage | Storage keys: `brooch.lang`, `brooch.theme`, sidebar flag (localStorage); `brooch.auth.intentId`, `brooch.onboarding.checkout` (package id + operation id), `brooch.onboarding.justCompleted` (timestamp) (sessionStorage). `grep localStorage|sessionStorage` over `src/` |
| Failed auth never treated as success | **PASS** | `session.store.ts:83-90` — any `/me` failure → `Anonymous`; guards admit only `Active` (`auth.guards.ts:41-64`) |
| Session restoration after reload | **PASS** | App initializer runs `/me` before routing; guards re-probe when stage is Active/Selection without payload (`auth.guards.ts:13-25`) |
| Session expiry / 401 | **PASS** | `Auth.SessionExpired` → `/session-expired`; other 401 on an authenticated, non-public request → local sign-out + `/login` (`api-error-handler.service.ts:62-76, 110-129`); public auth endpoints excluded |
| Logout clears state | **PASS with note** | `logout()` / `logoutAll()` clear user, companies, CSRF token, intent (`session.store.ts:157-191`). Checkout breadcrumb not cleared (**SEC-09**). Failed logout keeps the local session (**SEC-07**) |
| bfcache / Back after logout | **PASS** (20 Nov runtime) | `pageshow` handlers re-probe (`login.page.ts:271-286`, `shell-layout.ts:209-216`) |
| Multi-tab | **Info** — no sync (**SEC-08**) | – |
| Session list accuracy | **FAIL (backend)** — ACC-010 / #3114 | 20 Nov |
| Password policy | **FAIL (backend)** — 16-char cap, ACC-005 / #3109 | 20 Nov |
| Race: login sets `Active` before `/me` | **PASS** — guards treat "Active without payload" as needing `/me` | `auth.guards.ts:13-25` |

## 2. Interceptors and API security

| Check | Result | Evidence |
| --- | --- | --- |
| Credentials only to the Brooch API | **PASS today, weak matching** (**SEC-04**) | `withCredentials` and `X-Brooch-Application` added when `url.includes('/api/')` (`application-header.interceptor.ts:11-29`); all `HttpClient` calls use `API_ROUTES` (`environment.apiBaseUrl`) |
| Card data never sent with Brooch credentials | **PASS** | `moyasar-tokenization.service.ts:61` — `new HttpClient(inject(HttpBackend))` bypasses every interceptor; destination host pinned to `api.moyasar.com` (`provider-url.ts:10-45`, rejects userinfo, ports, non-https) |
| CSRF | **PASS** | `X-XSRF-TOKEN` on every unsafe API call except the public auth endpoints (`csrf.interceptor.ts:39-78`, `api-routes.ts:79-87`); one retry on `Auth.AntiforgeryFailed`, safe because the server rejected the first attempt. API antiforgery cookie is `SameSite=Strict; HttpOnly` but not `Secure` (**SEC-03**) |
| Credentials in URLs | **PASS with note** | No token in API URLs. Set/reset-password links carry `userId` + `code` by design (email link); the page removes them from the address bar (`set-password.page.ts:296-301`). Host Referrer-Policy is weaker than the page's (**SEC-02**) |
| Error handling leaks | **PASS** | Banner shows the server's localized message; Moyasar errors are dropped and replaced by fixed copy (`moyasar-tokenization.service.ts:99-103`); no stack traces shown; only `main.ts:5` logs (bootstrap failure) |
| Unsafe retries | **PASS** | No `retry` operator; payment polling is read-only |
| Session handling scope | **PASS** | 401 handling skips public auth endpoints; `/me`, `/me/companies`, `/auth/csrf` failures stay silent (`api-error-handler.service.ts:85-90`) |
| Dev-only header | **PASS** | `X-Brooch-Dev-Client` only when `sendDevClientHeader` (false in prod) and on a dev host; the header *name* string remains in `main.js` (harmless) |
| CORS assumptions | **PASS** | Staging API allows only the registered origin with credentials (preflight from `:4301` refused, 21 Nov) |
| Path encoding | **Low** (**SEC-06**) | `api-routes.ts:24-76` |

## 3. XSS and injection

Searched `src/` (excluding specs): `innerHTML`, `outerHTML`, `insertAdjacentHTML`,
`document.write`, `bypassSecurityTrust*`, `DomSanitizer`, `eval(`, `new Function`, `postMessage`,
`Renderer2`, `window.open` — **none**. All user and API text is rendered through interpolation.
Direct DOM work is limited to: theme attribute (`theme.service.ts:54`), the multi-select moving its
own panel to `<body>`, `history.replaceState` to scrub query parameters, and the pre-boot inline
script setting `textContent` / `nodeValue` from a hard-coded map. Third-party scripts: none.
`[style.*]` and `[class]` bindings use internal values only. **No XSS sink found.**

User-controlled URLs: `returnUrl` is accepted only as an in-app path (`error.model.ts:89-91`) and
used through the router — `/\host`-style values pass the check but are only handed to the router
(`auth.guards.ts:101-121`; all callers pass the router, as noted on 20 Nov). `?email=` on login is
length- and shape-checked (`login.service.ts`, `loginEmailFromQuery`). Server-supplied redirect
targets are checked for scheme only (**SEC-05**).

## 4. Authorization and access control

- Route guards check session stage, not permissions — by design (CLAUDE.md forbids
  permission-based guards for members / roles / teams); navigation hides admin pages without the
  read permission (`shell-layout.ts:175-185`).
- Direct URL to an admin page without permission: the API refuses (403, verified 20 Nov); the page
  then shows an error — or freezes, which is ACC-011.
- Write actions are hidden without `*.manage` permissions (e.g. `members.page.ts` `canManage()`);
  the server enforces them.
- Permission changes during a session: the SPA reads permissions from `/me` at load and on company
  switch only; a revoked permission keeps its button visible until reload, and the API refuses the
  action. Informational.
- Cross-tenant isolation: list resources are keyed on the current membership; a switch reloads
  them (verified 20 Nov at runtime).
- Possible over-coupling: Members needs Roles and Teams lookups (**REL-02**, needs verification).
- Backend authorization itself (BOLA on ids, role escalation via `PUT /roles/{id}/permissions`) is
  outside what this repo can show; the grant-scope filter in the UI
  (`roles.service.ts:75-106`) is a convenience, not a control.

## 5. Sensitive data

- **Secrets:** none in `src/`, `e2e/`, `public/` or the production bundle. The only key-like
  string is a placeholder in `moyasar-tokenization.service.spec.ts:11` (11 characters, test
  fixture). Moyasar's publishable key arrives per purchase from `POST /subscriptions` and is held in
  memory only (`checkout.store.ts:31`). Git history shows the same placeholder only.
- **Bundle:** no source maps; hosts present: `stg.api.brooch.sa` only (plus w3.org / angular.dev
  strings from the framework) — the production build targets staging (**O-7**).
- **Logs:** no `console.log` of user data; one `console.error` for bootstrap failure.
- **After logout:** in-memory user, companies, permissions and CSRF token cleared; page
  components are destroyed by navigation to `/login`.

## 6. Dependencies (fresh audit, 21 Nov)

| Check | Result |
| --- | --- |
| `npm audit` (all) | **0 vulnerabilities** |
| `npm audit --omit=dev` | **0 vulnerabilities** |
| Runtime dependencies | 10: Angular 22.3.0 packages ×6, `@ngx-translate/core` + `http-loader` 18.0.0, `rxjs` 7.8.2, `tslib` 2.8.1 |
| Outdated (non-breaking) | ngx-translate 18.1.0, tslib 2.9.1, prettier 3.10.1, tailwind 4.3.5, angular-eslint 22.8.0, playwright 1.65.1 (**SEC-10**) |
| Extraneous | `@vitest/coverage-v8` + deps (installed `--no-save` on 20 Nov; **QA-04**) |
| Overrides / resolutions | none |

No vulnerable package, so no reachability analysis was needed. `npm audit fix --force` was not
run. The result reflects the advisory database on 21 Nov 2026.

## 7. Security configuration (deployed staging host — passive header check)

| Header (`stg.account.brooch.sa`) | Value | Assessment |
| --- | --- | --- |
| Content-Security-Policy | `default-src 'self' http: https: ws: wss: data: blob: 'unsafe-inline'; frame-ancestors 'self';` | **Weak** — scripts from any origin and inline allowed (**SEC-01**) |
| Strict-Transport-Security | `max-age=31536000; includeSubDomains` | Good |
| Clickjacking | `frame-ancestors 'self'` | Good |
| X-Content-Type-Options | `nosniff` | Good |
| Referrer-Policy | `no-referrer-when-downgrade` | Weak (**SEC-02**) |
| Permissions-Policy | `interest-cohort=()` only | Could also deny camera, microphone, geolocation, payment (Info) |
| X-XSS-Protection | `1; mode=block` | Obsolete, harmless |

The repo contains no hosting configuration (no nginx file, Dockerfile or pipeline), so none of
these are controlled from this code base; they are **infrastructure requirements**. The
production host was not checked (no production deployment exists).

## 8. Forms and input validation

- Client validation is minimal by design and not a security boundary; the server validates
  (field errors arrive in `errors` and are mapped by `normalize-error.ts:28-49`).
- Known client gaps (UX, not security): ACC-001, 002, 004, 006, 007.
- No file upload or download in Account. Query parameters read: `returnUrl` (validated),
  `intentId` (opaque, scrubbed on failure), `userId` / `code` (sent to the API, scrubbed), `email`
  (shape-checked), `onboarded`, `activated`, `change`, `selectionRestartRequired` (flags only).

## 9. Previous security findings — independent status

| 20 Nov item | 21 Nov status | Evidence |
| --- | --- | --- |
| Token storage — PASS | **Verified** | §1 |
| CSRF — PASS | **Verified (code)**; cookie attributes → SEC-03 | §2 |
| Authorization (server enforces; UI FAIL #3115) | Server part not re-run; UI part **still open**, scope extended (ACC-011) | §4 |
| Cross-tenant — PASS | Code verified (resource keys); runtime not re-run | §4 |
| Sign out — PASS | Code verified; failure path → SEC-07 | §1 |
| Session listing — FAIL #3114 | **Still open** (backend) | – |
| Password policy — FAIL #3109 | **Still open** (backend) | – |
| Account enumeration — PASS | Not re-run (server behaviour) | – |
| Link reuse — PASS | Not re-run (server behaviour) | – |
| Open redirect `returnUrl` — PASS | **Verified** | §3 |
| Server redirects — Accepted risk | **Unchanged**, now tracked as SEC-05 for a decision | §3 |
| Card data — PASS | **Verified** | §2 |
| Production bundle — PASS; targets staging (O-7) | **Verified**; O-7 **still open** | §5 |
| XSS — PASS (static) | **Verified** | §3 |
| Dev header — PASS | **Verified** | §2 |
| "Not done: DAST, CSP / headers, dependency CVE scan" | Headers **now checked** (passive), dependency scan **done**; DAST still not done | §6, §7 |

No security finding was found to be wrongly marked resolved; none was resolved since 20 Nov.

## 10. Not verified (limits)

- Anything requiring a signed-in staging session in this audit: `brooch_sid` cookie attributes,
  runtime re-test of authorization, session revocation and the extended ACC-011 pages.
- Backend authorization (IDOR / BOLA, privilege escalation through role editing), rate limiting
  and server-side validation beyond what was observed on 20 Nov.
- The production host (does not exist yet) and any WAF / reverse-proxy behaviour.
- Automated DAST and penetration testing — not performed, and not authorised for this audit.

## 11. Remaining security issues

SEC-01 (Medium, infra + FE), SEC-02 (Low, infra), SEC-03 (Low, backend), SEC-04, 05, 06, 07
(Low, FE), SEC-08, 09, 10 (Info), plus open bugs ACC-005, ACC-010, ACC-014 and blocker O-7. Plan:
[SECURITY_IMPROVEMENT_PLAN.md](SECURITY_IMPROVEMENT_PLAN.md).
