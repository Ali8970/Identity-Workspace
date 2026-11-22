# Security improvement plan — Brooch Account

Created 21 Nov 2026 (no security plan existed; `SECURITY_AUDIT.md` of 20 Nov is a results table).
IDs match [IMPROVEMENT_MASTER_CHECKLIST.md](IMPROVEMENT_MASTER_CHECKLIST.md); evidence is in
[FINAL_DEEP_SECURITY_AUDIT.md](FINAL_DEEP_SECURITY_AUDIT.md).

No Critical or High security vulnerability was found. The items below are one Medium hardening
gap at the hosting layer, Low hardening items in the code, and backend items this repo cannot fix.
Front-end checks are not a security boundary: the API enforced authorization correctly in the
20 Nov tests (403 for a limited member) and remains the real control.

Security-related functional bugs already tracked elsewhere: **ACC-005 / #3109** (16-character
password cap, backend), **ACC-010 / #3114** (ended sessions listed Active, backend),
**ACC-014 / #3118** (manager change revokes the caller's session), **O-7** (production build
points at staging).

---

### SEC-01 — Hosting CSP does not restrict scripts; the payment page handles raw card data — Medium, release gate

- **Category:** Security configuration (infrastructure + front end).
- **Evidence:** `curl -D -` on `https://stg.account.brooch.sa/` and `/login` (21 Nov):
  `Content-Security-Policy: default-src 'self' http: https: ws: wss: data: blob: 'unsafe-inline';
  frame-ancestors 'self';` — any http(s) origin and inline script may run; no `object-src`,
  `base-uri` or `form-action`. The production host's headers are unknown (no production
  environment exists, O-7). `index.html` has two inline scripts: the theme/language pre-boot
  script (`src/index.html:78-161`) and the stylesheet media swap Angular's critical-CSS step
  injects into the built `index.html`.
- **Why it matters here:** the card form (`features/onboarding/ui/card-form.ts`) collects the full
  card number, expiry and CVC in this origin before posting them to Moyasar. Any injected script —
  from a future XSS, a compromised dependency or a third-party include — could read them. A
  strict CSP is the main browser-side control against that, and PCI DSS v4.0 requirements 6.4.3
  and 11.6.1 expect scripts on payment pages to be authorised and monitored.
- **Exploitability today:** not exploitable on its own — no XSS sink was found (no `innerHTML` /
  `bypassSecurityTrust*`). It is missing defence in depth.
- **Recommended policy** (adjust hosts to production):
  `default-src 'self'; script-src 'self' 'sha256-…' 'sha256-…'; style-src 'self' 'unsafe-inline';
  img-src 'self' data:; font-src 'self'; connect-src 'self' https://stg.api.brooch.sa
  https://api.moyasar.com; object-src 'none'; base-uri 'self'; form-action 'self';
  frame-ancestors 'self'`. Angular's `security.autoCsp` build option (available in the installed
  `@angular/build`, marked experimental) generates the script hashes automatically. 3-D Secure is a
  top-level navigation, so no `frame-src` is needed. Roll out as `Content-Security-Policy-Report-Only`
  first.
- **Dependencies:** DevOps (nginx), O-7 (production API host). **Complexity:** Medium.
- **Verification:** headers on staging and production; full journey incl. Moyasar test payment
  and 3DS with no CSP violations in the console / report endpoint; an injected
  `<script src="https://example.org/x.js">` is blocked.
- **Status:** NOT_STARTED.

### SEC-02 — `Referrer-Policy: no-referrer-when-downgrade` on the host — Low

- **Evidence:** response header on `stg.account.brooch.sa` (21 Nov). `index.html:12` sets
  `strict-origin-when-cross-origin` through a meta tag, which applies once parsed.
- **Why:** set-password and reset-password links carry `userId` + `code` in the URL until the page
  scrubs them (`set-password.page.ts:296-301`); the header should not be the weaker of the two.
- **Fix (infra):** `Referrer-Policy: strict-origin-when-cross-origin` (or `no-referrer`).
- **Complexity:** Small. **Verification:** header check. **Status:** NOT_STARTED.

### SEC-03 — API antiforgery cookie lacks `Secure`; duplicate HSTS — Low (backend)

- **Evidence:** `GET https://stg.api.brooch.sa/api/v1/auth/csrf` (21 Nov) sets
  `.AspNetCore.Antiforgery.*` with `path=/; samesite=strict; httponly` and no `secure`; two
  `Strict-Transport-Security` headers (one with `preload`). HSTS limits the practical risk.
- **Not verified:** attributes of the session cookie `brooch_sid` (needs a sign-in).
- **Fix (backend):** `CookieSecurePolicy.Always` for antiforgery; one HSTS header; confirm
  `brooch_sid` is `Secure; HttpOnly; SameSite=Lax|Strict`.
- **Status:** BLOCKED (backend team).

### SEC-04 — Credentials attached by URL substring, not by origin — Low

- **Location:** `includes('/api/')` in `core/interceptors/application-header.interceptor.ts:11`,
  `csrf.interceptor.ts:40`, `error.interceptor.ts:11`, `language.interceptor.ts:7`,
  `loading.interceptor.ts:18`.
- **Risk:** any future `HttpClient` call to another host whose URL contains `/api/` would carry
  the session cookie (`withCredentials: true`) and the CSRF token. Today every `HttpClient` call
  targets `API_ROUTES`, and the Moyasar call uses a bare `HttpBackend`, so nothing leaks now.
- **Fix:** one helper `isBroochApi(url)` = `url.startsWith(environment.apiBaseUrl + '/')`, used by
  all five interceptors.
- **Complexity:** Small. **Verification:** interceptor unit tests with a foreign `/api/` URL get no
  credentials / CSRF header. **Status:** NOT_STARTED.

### SEC-05 — Server-supplied navigation targets checked only for http(s) — Low

- **Location:** `core/error/api-error-handler.service.ts:51-54` (`redirectUrl` on
  `Auth.ApplicationAccessDenied` → `location.replace`), `features/auth/pages/select-company/
  select-company.page.ts:189-193`, `features/onboarding/services/onboarding-completion.service.ts:84-86`,
  `features/workspace/services/applications.service.ts` (app launch URLs) — all use
  `isNavigableRedirect` (`error.model.ts:77-87`), which accepts any http(s) URL.
- **Context:** recorded as "Accepted risk" on 20 Nov (trusted server input). The payment flow
  already pins its host (`core/payments/provider-url.ts`), so the code base has the pattern.
- **Fix:** allow-list `*.brooch.sa` (and the dev hosts) for SSO hand-offs, completion and launch
  URLs; refuse and log others.
- **Decision needed:** keep the accepted risk or add the allow-list. **Complexity:** Small.
- **Verification:** unit tests for accepted / refused hosts. **Status:** NOT_STARTED (decision).

### SEC-06 — Path parameters not URL-encoded — Low

- **Location:** `constants/api-routes.ts:24-76` (`/me/sessions/${sessionRef}`,
  `/memberships/${id}`, `/teams/${teamId}/members/${membershipId}`, …).
- **Risk:** values come from API responses, so exploitation needs a malicious server value; a
  value such as `../x` would send an authenticated request (incl. `DELETE`) to another path.
- **Fix:** `encodeURIComponent` in each builder. **Complexity:** Small.
- **Verification:** unit test with `a/b` and `..` ids. **Status:** NOT_STARTED.

### SEC-07 — Failed sign-out keeps the local session — Low

- **Location:** `shared/layouts/shell-layout.ts:275-286` and `features/workspace/pages/account/
  account.page.ts:316-327`: on an API failure the catch only resets the busy flag; the user stays
  signed in with an error banner. Select-company and onboarding instead drop the local session.
- **Risk:** on a shared computer with a flaky connection the user may walk away believing they
  signed out. The server session also stays alive, so a local clear alone is not a full fix.
- **Fix (decision):** on failure, clear local state and go to `/login` with a message that the
  server session may still be active, or keep the user in and make the banner explicit.
- **Status:** NOT_STARTED (decision).

### SEC-08 — No cross-tab session sync — Info

- Signing out in one tab leaves other tabs showing already-loaded data until their next API call
  returns 401 (which then signs them out). Fix if wanted: `BroadcastChannel('brooch-session')`
  message on sign-out / company switch. **Status:** NOT_STARTED (decision).

### SEC-09 — Checkout breadcrumb survives sign-out — Info

- `brooch.onboarding.checkout` in `sessionStorage` (package id + operation id,
  `checkout.store.ts:19`) is cleared on completion but not by `logout()` / `markAnonymous()`
  (`session.store.ts:157-191`). The backend re-validates the operation against the session, so the
  impact is a stale resume, not data exposure. Fix: clear it in `SessionStore.clear()`.
- **Status:** NOT_STARTED.

### SEC-10 — Dependency hygiene — Info

- `npm audit` / `npm audit --omit=dev` (21 Nov): **0 vulnerabilities**. 10 runtime + 14 dev
  dependencies; no deprecated or abandoned package found.
- Minor updates available: `@ngx-translate/core` and `http-loader` 18.0.0 → 18.1.0, `tslib`
  2.8.1 → 2.9.1, `prettier` 3.9.6 → 3.10.1, `tailwindcss` / `@tailwindcss/postcss` 4.3.3 → 4.3.5,
  `angular-eslint` 22.1.0 → 22.8.0, `@playwright/test` 1.63.0 → 1.65.1. Major versions
  (`typescript` 7, `vitest` 5, `jsdom` 31, `eslint` 10) are out of scope (compatibility).
- Extraneous: `@vitest/coverage-v8` and its dependencies (installed `--no-save`; see QA-04).
- **Fix:** apply the minor updates in one dependency commit; run `npm audit` in CI (QA-07).
- **Status:** NOT_STARTED.
