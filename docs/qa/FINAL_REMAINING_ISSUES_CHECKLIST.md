# Final remaining issues checklist — Brooch Account

21 Nov 2026. Every unresolved item, one row each. Full detail per ID:
[IMPROVEMENT_MASTER_CHECKLIST.md](IMPROVEMENT_MASTER_CHECKLIST.md). Paths are under `src/app/`
unless stated. Nothing here was resolved between 20 and 21 Nov.

| ID | Category | Sev | Evidence | Location | Recommended solution | Verification | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACC-008 | Functional / payment | High | #3112; 20 Nov staging run (`/payments/verify` Paid → next call 401 → bare `/login`) | `features/onboarding/pages/payment-result/payment-result.page.ts`; `core/error/api-error-handler.service.ts:71-76` | Remember success on `Paid`, hand off to sign-in with the notice | Test-mode payment shows confirmation; unit test for Paid + 401 | VERIFIED 22 Nov (48a138e; 201 unit + 154 e2e; staging: Growth plan paid with Moyasar test card + 3-D Secure → sign-in shows "Payment successful") — ADO #3112 not yet updated |
| ACC-011 | Reliability | High | #3115 runtime (20 Nov); 21 Nov code: same pattern in Account / My Access stats and Onboarding | `roles.page.ts:402-403`, `teams.page.ts` tree, `members.page.ts:684-686`, `account.page.ts:42,235-236`, `my-access.page.ts:40,189,200-201`, `onboarding.page.ts:261-294,393,407` | Guard `value()` reads / move into success branch; error panel + Retry; 403 message | Forced-error unit test per page; offline + limited-member journeys | VERIFIED 22 Nov (0f9589a; 197 unit + 154 e2e; staging: limited member gets the no-access panel on Members/Roles/Organization, owner gets Try again with the API cut and recovers) — ADO #3115 Ready for Test (22 Nov) |
| O-7 | Release config | Medium (blocker) | `environments/environment.prod.ts:4` → staging API | `src/environments/`, `angular.json` | Production environment + configuration | Prod bundle contains only the prod API host | BLOCKED (prod URL) |
| SEC-01 | Security config | Medium | Staging CSP header (21 Nov) allows any http(s) + inline script | Hosting (nginx); `src/index.html` inline scripts | Strict hash-based CSP (`autoCsp`), Report-Only first | No violations on full journey incl. 3DS; foreign script blocked | NOT_STARTED |
| ACC-001 | Functional / forms | Medium | #3105 | 5 auth pages (`[disabled]=…invalid()`) | Enable submit, show field messages on submit | Empty submit shows messages | NOT_STARTED |
| ACC-004 | Functional / forms | Medium | #3108 | `onboarding.page.ts` company step | Field error elements | Empty submit shows messages | NOT_STARTED |
| ACC-005 | Security policy | Medium | #3109 | Backend `PasswordRules.cs` | Raise max length (≥ 64) | 17+ char password accepted | BLOCKED (backend) |
| ACC-006 | Functional / forms | Medium | #3110 | `set-password.page.ts:229-230`, `reset-password.page.ts:216-217` | Show and validate rules client-side | Weak password message under the field | NOT_STARTED |
| ACC-007 | Functional / payment | Medium | #3111 | `features/onboarding/ui/card-form.ts` | Luhn, expiry, CVC slot, map provider errors | Each invalid card shows its own message | NOT_STARTED |
| ACC-014 | Functional / session | Medium | #3118 | `PUT /teams/{id}/manager` (backend); teams page | Backend: no revocation; FE: warn + handle | Self-assign keeps session | BLOCKED (backend) |
| ACC-002 | Functional / forms | Medium | #3106 | `features/auth/pages/register/register.page.ts` | `maxLength` + server field errors | Long name shows field message | NOT_STARTED |
| ACC-010 | Security / sessions | Medium | #3114 | `GET /me/sessions` (backend) | List only live sessions | Ended session disappears | BLOCKED (backend) |
| ACC-012 | Data | Medium | #3116 | `members.page.ts:719-748` | Stats from unfiltered totals | "Removed" filter keeps totals | NOT_STARTED |
| ACC-015 | Functional | Medium | #3119 | `members.page.ts:226-262` | Actions by membership status | Removed row has no Resend / Remove | NOT_STARTED |
| REL-02 | Reliability | Medium | Code: lookups failure fails page | `members.page.ts:677-681, 695-697` | Non-fatal lookups | `memberships.read`-only role sees the list | NOT_STARTED (verify first) |
| PERF-01 | Performance | Medium | Lighthouse mobile `/login` LCP 4.2–5.2 s, render delay 3.9 s | `app.config.ts:52-78`, `index.html`, routes | Preload translations; start route chunk early; fonts | Median mobile LCP < 3.0 s, CLS 0 | NOT_STARTED |
| PERF-06 | Performance / scale | Medium | 1,000 members → 586 ms task, 21.5k elements; 5,000 → 2.0 s | `members.page.ts:179`, `roles.page.ts:248`, `teams.page.ts:196` | Paging (server or client) after sizing decision | 1,000 rows: no task > 200 ms | NOT_STARTED (decision) |
| QA-01 | Test safety net | Medium | `playwright test`: 111 failed / 3 passed | `e2e/` (baselines 1 Nov) | Review diffs, re-baseline, fix order assertion | Suite green | COMPLETED 21 Nov (80bc0b4 + 0759efc — 114 of 114 pass) |
| QA-05 | Test coverage | Medium | 72 / 129 files never loaded by tests | workspace, auth, onboarding pages | Tests with each fix | Each fix has a regression test | NOT_STARTED |
| ACC-003 | Error handling | Low | #3107 | 24 `try/finally` without `catch` | Catch and route to the banner | No unhandled rejection in console | NOT_STARTED |
| ACC-009 | Copy | Low | #3113 | `core/auth/onboarded-notice.ts:6-10` | Trial-specific toast | Trial shows trial text | NOT_STARTED |
| ACC-013 | UX | Low | #3117 | 409 via global banner | Show inside the dialog | Duplicate shown in dialog | NOT_STARTED |
| PERF-02 | Performance | Low | Fonts 122 KB of 290 KB first load | `src/tailwind.css:291-313` | `unicode-range` subsets | EN login ≤ 60 KB fonts | NOT_STARTED |
| PERF-03 | Performance | Low | Serial `/me` → `/me/companies` | `core/auth/session.store.ts:93-100` | Parallel | Both start together | NOT_STARTED |
| PERF-04 | Performance | Low | `/me/companies` ×2 on Account | `account.service.ts:13-18`, `account.page.ts:298-302` | Use session companies; drop reload | One call | NOT_STARTED |
| PERF-05 | Performance | Low | Members loads `/roles` + `/teams/tree` | `members.page.ts:677-681` | Lazy teams tree | 3 calls on first load | NOT_STARTED |
| PERF-07 | Build | Low | 498.38 / 500 kB budget | `angular.json` | Budget policy | Decision recorded | NOT_STARTED |
| PERF-08 | Performance | Low | CSS 162 kB (95 kB SCSS) | `src/styles.scss`, `src/styles/` | Tailwind migration | ≤ 100 kB | NOT_STARTED |
| PERF-09 | Runtime | Low | 3 global capture listeners per multi-select | `shared/ui/multi-select/multi-select.ts:116-128` | Attach on open; passive | No listeners while closed | NOT_STARTED |
| PERF-10 | Runtime | Low | `matchMedia` per resize | `shared/layouts/shell-layout.ts:34,249-255` | `MediaQueryList` change | Same behaviour | NOT_STARTED |
| PERF-11 | Change detection | Low | Manual `tick()` ×3 | `global-error.service.ts:89-91`, `language.service.ts:79`, `shell-layout.ts:214` | Remove | Views still update | NOT_STARTED |
| PERF-12 | Rendering | Low | Per-check array filters | `roles/role-permission-tree.ts:138-206,425-453` | One computed map | Same UI | NOT_STARTED |
| PERF-13 | HTTP | Low | 3 sequential calls | `services/teams.service.ts:45-68` | `forkJoin` | Parallel in log | NOT_STARTED |
| PERF-15 | HTTP | Low | Duplicate CSRF primes possible | `interceptors/csrf.interceptor.ts:72-77`, `session.store.ts:105` | Single-flight prime | One `/auth/csrf` | NOT_STARTED |
| SEC-02 | Security config | Low | Header `no-referrer-when-downgrade` | Hosting | `strict-origin-when-cross-origin` | Header check | NOT_STARTED |
| SEC-03 | Security config | Low | Antiforgery cookie without `Secure`; HSTS ×2 | Backend | `Secure`; one HSTS | Header check | BLOCKED (backend) |
| SEC-04 | API security | Low | `includes('/api/')` matching | 5 interceptors | Origin match | Foreign URL gets no credentials | NOT_STARTED |
| SEC-05 | Redirects | Low | Scheme-only checks | `api-error-handler.service.ts:51-54` and 3 more | `*.brooch.sa` allow-list | Foreign host refused | NOT_STARTED (decision) |
| SEC-06 | Injection hardening | Low | Unencoded path params | `constants/api-routes.ts:24-76` | `encodeURIComponent` | Unit test | NOT_STARTED |
| SEC-07 | Session | Low | Failed sign-out keeps session | `shell-layout.ts:275-286`, `account.page.ts:316-327` | Decide behaviour | Journey with API down | NOT_STARTED (decision) |
| QA-02 | Tooling | Low | Lint exit 1 (66 errors in `coverage/`) | `eslint.config.js` | Ignore generated folders | `npm run lint` 0 | COMPLETED 21 Nov (04fbdd5 — lint exit 0) |
| QA-03 | Tooling | Low | `check:app-shell` always fails | `scripts/check-app-shell.mjs` | Repair | Passes; detects drift | COMPLETED 21 Nov (b78d670 — passes, catches drift) |
| QA-04 | Tooling | Low | Coverage provider extraneous | `package.json` | Declare | Coverage from `npm ci` | COMPLETED 21 Nov (5836dc9 — coverage runs) |
| QA-06 | Code quality | Low | Reactive Forms in filter bar | `shared/ui/list-filter-bar/list-filter-bar.ts:2,6,104` | Signal Forms | Same behaviour | NOT_STARTED |
| QA-07 | Tooling | Low | No CI / hooks | repo root | Pipeline or hook | Failing check blocks merge | NOT_STARTED |
| FMT-01 | Formatting | Low | `prettier --check`: 236 files (113 ignoring EOL; 60 in `src`) | `.prettierrc`, no `.gitattributes` / `.prettierignore` / scripts | See master checklist §G | `format:check` exits 0 | NOT_STARTED |
| PERF-14 | Caching | Info | Lookups re-read each visit | workspace services | Keep, or store with invalidation | Decision | NOT_STARTED (decision) |
| SEC-08 | Session | Info | No cross-tab sync | `core/auth/session.store.ts` | `BroadcastChannel` | Decision | NOT_STARTED (decision) |
| SEC-09 | Data retention | Info | Checkout breadcrumb survives sign-out | `features/onboarding/services/checkout.store.ts` | Clear in `SessionStore.clear()` | Storage empty after sign-out | NOT_STARTED |
| SEC-10 | Dependencies | Info | 0 advisories; minors outdated | `package.json` | Minor updates | `npm audit` 0, build/tests green | NOT_STARTED |
| O-1 | Product | Info | Pending invitee counted twice | Members stats | Decision | – | BLOCKED (decision) |
| O-2 | Backend data | Info | `hasActiveSubscription` true while onboarding | Login response | Reproduce, then backend | – | BLOCKED (backend) |
| O-3 | Catalogue data | Info | Package text errors | Administration data | Fix in Administration | – | BLOCKED (other app) |
| O-4 | Product | Info | Names required vs optional | Register | Decision | – | BLOCKED (decision) |
| O-5 | QA | Info | #2363 did not reproduce | – | Owner retests / closes | – | NOT_STARTED |
| PEF-01 | Performance | – | No provider form in this repo | Lives in Administration | Run there if wanted | – | NOT_APPLICABLE |

**Totals:** 55 open (High 2, Medium 17, Low 27, Info 9) + 1 not applicable.

### Added during Phase 0 (21 Nov 2026) — totals become 57 open (Low 29)

| ID | Category | Sev | Evidence | Location | Recommended solution | Verification | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACC-016 | UI / theme | Low | Dark-theme screenshots: heading `#142032` on dark panel | `applications.page.ts:128,133` | Theme tokens or a `data-theme` dark variant | Visual in dark theme | NOT_STARTED |
| QA-08 | Build | Low | Doc text added an unused utility class to the global CSS | `src/tailwind.css:1` | `@source not "../docs"` | CSS hash unaffected by docs | VERIFIED 22 Nov (7c5d7a9; one unused rule .blur dropped; probe doc no longer changes the CSS; 154 e2e unchanged) |

### Added from the staging journeys (22 Nov 2026) — open total 58

| ID | Category | Sev | Evidence | Location | Recommended solution | Verification | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ACC-017 | UI / encoding | Low | Team form path "Organization â€¦ CRM â€¦" | `src/styles/_workspace.scss:3332,3347` | Restore `›` / `‹` | Visual of team form | NOT_STARTED |
| ACC-018 | i18n | Low | Arabic picker shows "Active" | `select-company.page.ts:96` | Translate known statuses | Arabic picker | NOT_STARTED |
