# Improvement master checklist — Brooch Account

The single source of truth for every open improvement on the Account SPA (`Brooch-Identity`).
Created 21 Nov 2026 by the final performance and security audit. Before this date the open items
lived only in the 20 Nov QA reports (`BUG_REPORT.md`, `PERFORMANCE_AUDIT.md`, `SECURITY_AUDIT.md`,
`TEST_COVERAGE_REPORT.md`). Every item from those reports is carried over here with its original
ID; nothing was dropped.

Related documents (all in `docs/qa/`):

| Document | Role |
| --- | --- |
| [IMPROVEMENT_ROADMAP.md](IMPROVEMENT_ROADMAP.md) | Order, phases, dependencies, release blockers |
| [PERFORMANCE_OPTIMIZATION_CHECKLIST.md](PERFORMANCE_OPTIMIZATION_CHECKLIST.md) | Performance tasks in full |
| [SECURITY_IMPROVEMENT_PLAN.md](SECURITY_IMPROVEMENT_PLAN.md) | Security tasks in full |
| [FINAL_REMAINING_ISSUES_CHECKLIST.md](FINAL_REMAINING_ISSUES_CHECKLIST.md) | Every unresolved item, one row each |
| [FINAL_DEEP_PERFORMANCE_AUDIT.md](FINAL_DEEP_PERFORMANCE_AUDIT.md) / [FINAL_DEEP_SECURITY_AUDIT.md](FINAL_DEEP_SECURITY_AUDIT.md) | Evidence |
| [PROVIDER_EDIT_FORM_PERFORMANCE_INVESTIGATION.md](PROVIDER_EDIT_FORM_PERFORMANCE_INVESTIGATION.md) | Why that task is not applicable to this repo |
| [FINAL_AUDIT_MASTER_SUMMARY.md](FINAL_AUDIT_MASTER_SUMMARY.md) | One-page result |

## Rules that apply to every task

- **No fix is applied without your approval for that specific change** (standing rule: behaviour,
  UI, API sequence, auth and validation are not changed without per-change approval).
- Each fix: failing test first → fix → `ng test`, `ng build`, lint, the relevant E2E/visual check,
  and the related staging journey → Azure DevOps update only after the retest passes.
- Formatting-only changes never share a commit with functional changes.

## Status legend

`NOT_STARTED` · `IN_PROGRESS` · `BLOCKED` (needs backend, infrastructure, credentials or a product
decision) · `COMPLETED` (reported done, not yet independently verified) · `VERIFIED` (confirmed by
code inspection and testing) · `NOT_APPLICABLE` (with reason).

**Status change log, 21 Nov 2026:** no item changed status. No fix commit exists after `d37131a`
(the commit the 20 Nov audit ran on), and each open bug was re-checked against the current code
and is still present. No item can be marked `COMPLETED` or `VERIFIED`.

## Summary

| Group | Items | Critical | High | Medium | Low | Info |
| --- | --- | --- | --- | --- | --- | --- |
| Functional bugs from 20 Nov (ACC-001 – ACC-015) | 15 | 0 | 2 | 10 | 3 | 0 |
| 20 Nov observations still needing action (O-1 – O-5, O-7) | 6 | 0 | 0 | 1 (O-7, release blocker) | 0 | 5 |
| New reliability (REL) | 1 | 0 | 0 | 1 | 0 | 0 |
| New performance (PERF) | 15 | 0 | 0 | 2 | 12 | 1 |
| New security (SEC) | 10 | 0 | 0 | 1 | 6 | 3 |
| New test / tooling quality (QA) | 7 | 0 | 0 | 2 | 5 | 0 |
| Formatting (FMT) | 1 | 0 | 0 | 0 | 1 | 0 |
| Provider Edit Form (PEF) | 1 | – | – | – | – | – (not applicable here) |
| **Total open** | **55** (+1 N/A) | **0** | **2** | **17** | **27** | **9** |

ACC-011 (#3115) also gained scope in this audit (two more pages and the onboarding wizard) — see
its entry; that is an update, not a new item.

---

## A. Functional bugs carried over from the 20 Nov QA audit

Full steps, evidence and recordings are in the Azure DevOps items and `BUG_REPORT.md`. Each row
was re-checked against the current code on 21 Nov.

| ID | ADO | Sev | Pri | Title | Location | 21 Nov re-check | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ACC-008 | #3112 | High | 1 | Payer lands on bare sign-in after a successful payment | `features/onboarding/pages/payment-result/payment-result.page.ts` (`markCompleteIfDone`, only `Completed` remembered); `core/error/api-error-handler.service.ts:71-76` (401 → `/login`) | Still present | FE | VERIFIED 22 Nov (48a138e; 201 unit + 154 e2e; staging: Growth plan paid with Moyasar test card + 3-D Secure → sign-in shows "Payment successful") — ADO #3112 not yet updated |
| ACC-011 | #3115 | High | 2 | Pages frozen on skeleton when their load fails (403 / 500 / offline) | `roles.page.ts:402-403`, `teams.page.ts` (`tree.value`), `members.page.ts:684-686` — **scope extended 21 Nov, see below** | Still present; scope larger | FE | VERIFIED 22 Nov (0f9589a; 197 unit + 154 e2e; staging: limited member gets the no-access panel on Members/Roles/Organization, owner gets Try again with the API cut and recovers) — ADO #3115 Ready for Test (22 Nov) |
| ACC-001 | #3105 | Medium | 2 | Sign-in forms: submit disabled, no field messages | `[disabled]="…form().invalid()"` in login.page.ts:153, register.page.ts:223, forgot-password.page.ts:90, reset-password.page.ts:186, set-password.page.ts:198 | Still present | FE | NOT_STARTED |
| ACC-004 | #3108 | Medium | 2 | Onboarding company step: no field messages | `onboarding.page.ts` (company step has no error elements) | Still present | FE | NOT_STARTED |
| ACC-005 | #3109 | Medium | 2 | Password policy caps at 16 characters | Backend `PasswordRules.cs` `.MaximumLength(16)` | Not re-testable from FE | **BE** | BLOCKED (backend) |
| ACC-006 | #3110 | Medium | 2 | Set/reset password: rules not shown, errors only in banner | `set-password.page.ts:229-230`, `reset-password.page.ts:216-217` (`required` only) | Still present | FE | NOT_STARTED |
| ACC-007 | #3111 | Medium | 2 | Card form: expired / invalid card only in banner; CVC message hidden | `features/onboarding/ui/card-form.ts` (no Luhn, no past-date check) | Still present | FE | NOT_STARTED |
| ACC-014 | #3118 | Medium | 2 | Making yourself team manager signs you out | `PUT /teams/{id}/manager` revokes the caller's session | Not re-testable without login | **FE + BE** | BLOCKED (backend part) |
| ACC-002 | #3106 | Medium | 3 | Register: no length limits, raw `CompanyName.TooLong` | `register.page.ts` (no `maxLength`) | Still present | FE | NOT_STARTED |
| ACC-010 | #3114 | Medium | 3 | Ended sessions still listed as Active | `GET /me/sessions` | Not re-testable without login | **BE** | BLOCKED (backend) |
| ACC-012 | #3116 | Medium | 3 | Members stat cards recount the filtered list | `members.page.ts:719-748` (`memberStats` reads the status-filtered `members()`) | Still present | FE | NOT_STARTED |
| ACC-015 | #3119 | Medium | 3 | Removed member still shows Resend / Remove, both fail | `members.page.ts:226-262` (actions keyed on `isPending` / `!isOwner`, not on status) | Still present | FE | NOT_STARTED |
| ACC-003 | #3107 | Low | 3 | Unhandled errors in console after failed form requests | `try { await firstValueFrom(...) } finally {}` without `catch` — 24 sites across auth and workspace pages | Still present | FE | NOT_STARTED |
| ACC-009 | #3113 | Low | 3 | Free trial says "Payment successful" | `core/auth/onboarded-notice.ts:6-10` | Still present | FE | NOT_STARTED |
| ACC-013 | #3117 | Low | 3 | Duplicate invite / role code only in banner over the dialog | 409 handled by the global banner | Still present | FE | NOT_STARTED |

### ACC-011 — scope extension (21 Nov 2026)

- **New evidence.** Angular 22 `resource.value()` throws `ResourceValueError` when the resource is
  in error (`node_modules/@angular/core/fesm2022/_resource-chunk.mjs:234-235`), even when a
  `defaultValue` is given. Two more pages read `value()` outside their error branch:
  - Account: `<app-list-stats [stats]="accountStats()">` at `account.page.ts:42` sits above the
    `@if (showSkeleton()) … @else if (loadFailed())` block; `accountStats` reads `companies()` /
    `sessions()` = `accountData.value()` (`account.page.ts:235-236`).
  - My Access: `<app-list-stats [stats]="accessStats()">` at `my-access.page.ts:40`;
    `accessStats` reads `roles()` = `access.value()` (`my-access.page.ts:189, 200-201`).
  - Onboarding wizard: no error state at all. `tenant` / `catalogue` resources
    (`onboarding.page.ts:261-294`) are read by the template and by two effects
    (`onboarding.page.ts:393, 407`).
- **Confidence.** Confirmed by code and, on 21 Nov, at runtime with mocked failures on all seven screens (Members, Roles, Teams, My Access, Account, onboarding company and package — 403, 500 and offline: 21 of 21 freeze, console `ResourceValueError`; `e2e/error-paths.spec.ts`). Same pattern that froze Roles and Organization at runtime on
  20 Nov. Not reproduced at runtime on 21 Nov (needs a signed-in staging session).
- **Fix (one change for all six pages).** Read values through a guard (`hasValue() ? value() :
  fallback`) or move every `value()` read, including the stats strips, inside the success branch;
  show the existing error panel with Retry; for 403 show an access message (O-6). Onboarding gets
  the same error panel.
- **Verification.** Unit test per page that forces the resource into error and asserts the error
  panel renders; staging journey: limited member opens each page; DevTools offline reload of each
  page.

---

## B. Observations from 20 Nov that still need an owner

| ID | Item | Sev | Why it matters | Next step | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- |
| O-7 | `environment.prod.ts:4` points the production build at the **staging** API; no production environment exists | Medium — **release blocker** | A production deploy would talk to staging | Add a production environment file + `angular.json` configuration once the production API URL is known; keep `index.html` preconnect in sync | DevOps + FE | BLOCKED (needs prod URL) |
| O-1 | Pending invitee counted as both Active and Pending activation | Info | Card meaning unclear | Product decision | Product | BLOCKED (decision) |
| O-2 | Login response flags an Onboarding company `hasActiveSubscription: true` | Info | Picker badge could be wrong | Reproduce with a two-company user; then backend | BE | BLOCKED (backend) |
| O-3 | Staging package catalogue text ("Landloard", missing Arabic) | Info | Catalogue data | Fix in Administration | Admin data | BLOCKED (other app) |
| O-4 | #2365 / #2366 say names required on Register; form says optional | Info | Conflicting requirement | Product decision | Product | BLOCKED (decision) |
| O-5 | #2363 "reset link always expired" did not reproduce | Info | Existing bug may be closable | Owner retests and closes | QA | NOT_STARTED |
| O-6 | Retrying a 403 never helps on Members | – | – | Folded into ACC-011 | – | (merged) |

---

## C. New reliability finding (21 Nov)

### REL-02 — Members page fails entirely when Roles or Teams lookups are refused — Medium (needs verification)

- **Location:** `features/workspace/pages/members/members.page.ts:677-681` (`lookups` loads
  `GET /roles` and `GET /teams/tree`), `:695-697` (`loadFailed` includes `lookups`).
- **Root cause:** the member list needs only `/memberships`, but the page treats a failure of the
  two lookups as a page failure. A custom role with `identity.memberships.read` but without
  `identity.roles.read` or `tenant.teams.read` would get a 403 on a lookup.
- **Impact:** that user cannot see the member list they are allowed to read (and, until ACC-011 is
  fixed, the page may freeze).
- **Evidence:** code only. Whether the API really refuses `/roles` or `/teams/tree` to such a role
  is a backend rule this repo cannot show.
- **Fix:** load lookups independently; on failure, hide the role filter / invite catalogue instead
  of failing the page. Loading `/teams/tree` only when the invite dialog opens also helps PERF-05.
- **Dependencies:** a staging role with `memberships.read` only (test data); ACC-011.
- **Complexity:** Small. **Verification:** staging journey with that role; unit test with lookups in
  error and directory loaded. **Status:** NOT_STARTED (verification first).

---

## D. Performance (new, 21 Nov)

Full detail, evidence and acceptance criteria: [PERFORMANCE_OPTIMIZATION_CHECKLIST.md](PERFORMANCE_OPTIMIZATION_CHECKLIST.md).

| ID | Sev | Pri | Title | Location | Complexity | Status |
| --- | --- | --- | --- | --- | --- | --- |
| PERF-01 | Medium | 3 | Mobile LCP 4.2–5.2 s on public pages (Lighthouse, simulated slow 4G) — serial boot chain | `app.config.ts:52-78`, `index.html`, `app.routes.ts` | Medium | NOT_STARTED |
| PERF-06 | Medium | 3 | Lists render every row; 1,000 members → 21.5k elements, 586 ms long task; 5,000 → 107k, 2.0 s | `members.page.ts:179`, `roles.page.ts:248`, `teams.page.ts:196`; API has no paging | Medium–Large | NOT_STARTED (needs expected tenant size) |
| PERF-02 | Low | 4 | Three font files (122 KB, 42% of first-load bytes) compete with main.js | `src/tailwind.css:291-313` | Small | NOT_STARTED |
| PERF-03 | Low | 4 | `/me` → `/me/companies` run one after the other on every full load | `core/auth/session.store.ts:93-100` | Small (API order change → approval) | NOT_STARTED |
| PERF-04 | Low | 3 | Account re-fetches `/me/companies` (x2 per load; up to x3 on switch) | `account.service.ts:13-18`, `account.page.ts:226-233, 298-302` | Small | NOT_STARTED |
| PERF-05 | Low | 4 | Members loads `/roles` + `/teams/tree` up front | `members.page.ts:677-681` | Small | NOT_STARTED |
| PERF-07 | Low | 4 | Initial bundle 498.38 kB — 1.6 kB under the 500 kB warning budget | `angular.json` budgets | Small | NOT_STARTED |
| PERF-08 | Low | 5 | Global CSS 162 kB raw, 95 kB of it legacy SCSS | `src/styles.scss`, `src/styles/*.scss` | Large (Tailwind migration) | NOT_STARTED |
| PERF-09 | Low | 5 | Multi-select keeps 3 global capture listeners per instance while closed | `shared/ui/multi-select/multi-select.ts:116-128` | Small | NOT_STARTED |
| PERF-10 | Low | 5 | Shell runs `matchMedia` on every resize event | `shared/layouts/shell-layout.ts:34, 249-255` | Small | NOT_STARTED |
| PERF-11 | Low | 5 | Manual `appRef.tick()` in a zoneless app (each countdown second, language switch) | `global-error.service.ts:89-91`, `language.service.ts:79`, `shell-layout.ts:214` | Small | NOT_STARTED |
| PERF-12 | Low | 5 | Permission tree recomputes filtered arrays per module/resource/entry each check | `roles/role-permission-tree.ts:138-206, 425-453` | Small | NOT_STARTED |
| PERF-13 | Low | 5 | Manager candidates: 3 sequential calls, the last is independent | `services/teams.service.ts:45-68` | Small | NOT_STARTED |
| PERF-15 | Low | 5 | Concurrent writes each prime `/auth/csrf`; every session refresh drops the token | `interceptors/csrf.interceptor.ts:72-77`, `session.store.ts:105` | Small | NOT_STARTED |
| PERF-14 | Info | 6 | No cross-page caching of lookups (a sidebar cycle reads `/roles` and `/teams/tree` twice) | workspace services | – | NOT_STARTED (decision: keep fresh) |

## E. Security (new, 21 Nov)

Full detail: [SECURITY_IMPROVEMENT_PLAN.md](SECURITY_IMPROVEMENT_PLAN.md).

| ID | Sev | Pri | Title | Location | Owner | Complexity | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SEC-01 | Medium | 1 (release gate) | Hosting CSP allows any http(s) script and inline script; the payment page handles raw card data | Staging nginx (observed); `index.html` inline scripts | Infra + FE | Medium | NOT_STARTED |
| SEC-02 | Low | 4 | Host sends `Referrer-Policy: no-referrer-when-downgrade` | Staging nginx | Infra | Small | NOT_STARTED |
| SEC-03 | Low | 4 | API antiforgery cookie has no `Secure` attribute; HSTS sent twice | `stg.api.brooch.sa` | BE / Infra | Small | BLOCKED (backend) |
| SEC-04 | Low | 4 | Credentials and CSRF token attached by substring `'/api/'` match, not by origin | 5 interceptors (`includes('/api/')`) | FE | Small | NOT_STARTED |
| SEC-05 | Low | 4 | Server-supplied SSO / completion / app URLs followed with only a scheme check | `api-error-handler.service.ts:51-54`, `select-company.page.ts:189-193`, `onboarding-completion.service.ts:84-86`, `applications.service.ts` | FE (+ decision) | Small | NOT_STARTED |
| SEC-06 | Low | 5 | Path parameters inserted into API URLs without encoding | `constants/api-routes.ts:24-76` | FE | Small | NOT_STARTED |
| SEC-07 | Low | 5 | Failed sign-out keeps the local session (shell, Account page) | `shell-layout.ts:275-286`, `account.page.ts:316-327` | FE (+ decision) | Small | NOT_STARTED |
| SEC-08 | Info | 6 | No cross-tab session sync | `core/auth/session.store.ts` | FE | Medium | NOT_STARTED (decision) |
| SEC-09 | Info | 6 | Checkout breadcrumb survives sign-out in the tab | `onboarding/services/checkout.store.ts`; `session.store.ts:157-177` | FE | Small | NOT_STARTED |
| SEC-10 | Info | 6 | Dependency hygiene: 0 advisories; minor updates and extraneous packages | `package.json`, `node_modules` | FE | Small | NOT_STARTED |

## F. Test and tooling quality (new, 21 Nov)

| ID | Sev | Pri | Title | Evidence | Fix | Complexity | Acceptance | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| QA-01 | Medium | **1 (prerequisite for every fix)** | Mocked E2E / visual suite fails **111 of 114** | `npx playwright test` 21 Nov: 3 passed. Baselines last updated 1 Nov (`fa0352c`); since then font (Somar Sans), logos, loading UI changed. `applications.spec.ts:22` expects LandLord first, UI now shows Listing first | Review each diff to confirm it is an intended change, re-baseline in its own commit, update the catalogue-order assertion. Any diff that is NOT intended becomes a bug | Medium | `npx playwright test` green on a clean checkout | COMPLETED 21 Nov (80bc0b4 + 0759efc — 114 of 114 pass) |
| QA-05 | Medium | 2 | Real unit coverage is low: 72 of 129 source files never loaded; members / roles / teams pages untested | `TEST_COVERAGE_REPORT.md` (20 Nov) — unchanged | Add tests with each fix (failing test first), prioritising pages touched by ACC-011 / ACC-012 / ACC-015 | Large (ongoing) | Each fixed defect has a regression test | NOT_STARTED |
| QA-02 | Low | 1 | `npm run lint` exits 1 | 66 errors + 3 warnings, all in the untracked `coverage/` output; `src` has 0 errors, 5 warnings (`login.page.ts:184-189` `inject-at-top`) | Add `coverage/**`, `test-results/**`, `playwright-report/**` to `eslint.config.js` ignores; move the 5 `inject()` lines to the top | Small | `npm run lint` exits 0 | COMPLETED 21 Nov (04fbdd5 — lint exit 0) |
| QA-03 | Low | 2 | `npm run check:app-shell` always fails | Script looks for `data-shell-part` attributes that `index.html` and `auth-layout.ts` no longer have, so the pre-boot CLS guard checks nothing | Restore the attributes or rewrite the script to compare BEM classes | Small | Script passes; deliberately drifting one class makes it fail | COMPLETED 21 Nov (b78d670 — passes, catches drift) |
| QA-04 | Low | 2 | Coverage provider not declared | `@vitest/coverage-v8@4.1.12` installed with `--no-save` on 20 Nov, now extraneous in `npm ls` | Add it to `devDependencies` (or remove it) | Small | `ng test --coverage` works from `npm ci` | COMPLETED 21 Nov (5836dc9 — coverage runs) |
| QA-06 | Low | 5 | Reactive Forms used next to Signal Forms | `shared/ui/list-filter-bar/list-filter-bar.ts:2,6,104`, `members.page.ts:4,662` (`FormControl`); CLAUDE.md asks for Signal Forms everywhere. No bundle saving (Signal Forms imports `@angular/forms`) | Replace the search `FormControl` with a signal + Signal Forms field | Small | Lint/tests green; filter behaviour identical (visual + E2E) | NOT_STARTED |
| QA-07 | Low | 3 | No CI pipeline or git hooks in the repo | No workflow / pipeline / husky files tracked | Add a pipeline (or hook) running lint, `tsc`, `ng test`, `ng build`, `format:check` | Small–Medium | A failing check blocks a merge | NOT_STARTED |

## G. Formatting

### FMT-01 — Enforce Prettier — Low, priority 5

- **Current setup:** `prettier@3.9.6` in devDependencies; `.prettierrc` = `printWidth 100`,
  `singleQuote`, Angular parser for `*.html`; `.editorconfig` (2 spaces, UTF-8, final newline). No
  `.prettierignore`, no `format` scripts, no hooks, no CI, `.vscode/settings.json` does not format
  on save. ESLint (`eslint.config.js`) uses `typescript-eslint` recommended + stylistic and
  angular-eslint; none of these are formatting rules, so no ESLint/Prettier conflict was found and
  `eslint-config-prettier` is not needed.
- **Measured (non-mutating `prettier --check`, 21 Nov):**
  - Default check: **236 files** differ, including 160 of 167 `src` files. Most of that is line
    endings: `core.autocrlf=true`, no `.gitattributes`, so the working tree mixes **238 CRLF** and
    **71 LF** files while the index holds LF.
  - Line endings ignored (`--end-of-line auto`): **113 files** differ — **60 in `src`** (52 source,
    8 specs; about 1,700 changed diff lines, mostly re-wrapping to the 100 column width), 24 vendored
    `.agents/` skill docs, 18 `docs/`, 2 `e2e/`, `public/i18n/ar.json` + `en.json`, and root files
    (`AGENTS.md`, `CLAUDE.md`, `README.md`, `eslint.config.js`, `.postcssrc.json`,
    `.vscode/settings.json`, `scripts/check-app-shell.mjs`).
  - Already ignored through `.gitignore`: `dist/`, `coverage/`, `.angular/`, `test-results/`.
- **Required configuration:**
  1. `.gitattributes`: `* text=auto eol=lf` (plus `*.png binary`), then `git add --renormalize .`
     in its own commit.
  2. `.prettierrc`: add `"endOfLine": "lf"` explicitly; keep `printWidth 100` and `singleQuote`
     (existing convention).
  3. `.prettierignore`: `.agents/`, `e2e/**/*-snapshots/`, `package-lock.json`, `skills-lock.json`,
     `docs/qa/evidence/`, plus what `.gitignore` already covers.
  4. Scripts: `"format": "prettier --write ."`, `"format:check": "prettier --check ."`.
  5. Optional: `lint-staged` + `husky` pre-commit running `prettier --write` on staged files (fits
     the "light LandLord gate" you chose); `format:check` in CI (QA-07); VS Code
     `editor.formatOnSave` with the Prettier extension in `.vscode/settings.json`.
- **Implementation:** one formatting-only commit (no functional change), recorded in
  `.git-blame-ignore-revs`; done when no other branch is open, to avoid merge conflicts.
- **Dependencies:** QA-02 (so `lint` is green before and after), QA-01 (visual suite proves no
  rendering change).
- **Complexity:** Small (configuration) + one mechanical commit.
- **Acceptance criteria:** `npm run format:check` exits 0 without changing files; `ng build`
  output byte-identical in behaviour (same bundle names except hashes, tests 175/175, E2E/visual
  green); new CRLF files cannot enter the index; formatting commit contains no non-whitespace,
  non-wrapping change (`git diff -w --stat` review).
- **Status:** NOT_STARTED.

## H. Provider Edit Form

### PEF-01 — Provider Edit Form performance — NOT_APPLICABLE to this repository

There is no provider edit form in the Account SPA. The only "provider" code here is the Moyasar
payment provider. The form lives in the **Administration** app
(`D:\Project\Brooch\Adminstration-qa\src\app\features\service-providers\`), which already has its
own `PROVIDER_EDIT_FORM_PERFORMANCE_INVESTIGATION.md` and improvement plan under
`Adminstration-qa/.claude/reports/`. That repository was not audited or changed here. Details:
[PROVIDER_EDIT_FORM_PERFORMANCE_INVESTIGATION.md](PROVIDER_EDIT_FORM_PERFORMANCE_INVESTIGATION.md).

---

## Verified as still sound (no task)

Independently re-checked on 21 Nov — evidence in the two final audit reports:

- Session in an HttpOnly cookie; no token in `localStorage` / `sessionStorage` (storage holds only
  theme, language, sidebar, login intent id, checkout breadcrumb, a timestamp).
- CSRF header on every unsafe API call; one retry on `Auth.AntiforgeryFailed`.
- A failed `/me` boot is treated as signed out, never as signed in (`session.store.ts:83-90`).
- `returnUrl` only accepted as an in-app path (`error.model.ts:89-91`).
- Card data goes only to `api.moyasar.com`, through a bare `HttpBackend`, after a host allow-list
  check (`provider-url.ts`, `moyasar-tokenization.service.ts`).
- No `innerHTML`, `bypassSecurityTrust*`, `eval` or `postMessage` in app code.
- No source maps and no secrets in the production bundle; the only API host is `stg.api.brooch.sa`.
- `npm audit` and `npm audit --omit=dev`: 0 vulnerabilities.
- Payment polling bounded (2 s → 5 s, 120 s deadline, back-off to 15 s) and cleaned up on destroy.
- No memory, DOM-node or listener growth over 120 public-page navigations and 150 signed-in
  (mocked) navigations.
- Production build, type-check (app + spec) and 175/175 unit tests pass.

---

## Addendum — found while running Phase 0 (21 Nov 2026)

Totals above become **57 open** (Low 29). Both items are also in the remaining-issues checklist
and the roadmap.

| ID | Sev | Pri | Title | Evidence | Location | Fix | Complexity | Acceptance | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ACC-016 | Low | 3 | "All applications" heading nearly unreadable in the app's dark theme; panel keeps a bright light border | Visual run 21 Nov: `applications-dark-en-desktop` / `dark-ar-desktop` screenshots. The heading uses `text-[#142032] dark:text-text`; Tailwind's default `dark:` follows the **OS** colour scheme, while the app's theme is `data-theme="dark"` on `<html>`, so with OS light + app dark the heading stays `#142032` on a dark panel. Only `dark:` class in the code base. Present since `aa7d482` (26 Oct) | `features/workspace/pages/applications/applications.page.ts:128,133` | Use theme tokens (`text-text`, a token border) as the rest of the app does, or define `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *))` in `src/tailwind.css` | Small | Heading readable in app-dark with OS light and OS dark; light theme unchanged (visual) | NOT_STARTED |
| QA-08 | Low | 2 | Tailwind scans untracked docs, so report text can change the shipped CSS | Writing the 21 Nov reports added an unused utility class to the global CSS (162.08 → 162.10 kB); rebuilding without the new reports gave the original `styles-PITAHAFN.css`. Docs reworded; CSS back to baseline | `src/tailwind.css:1` (`@import 'tailwindcss'` with automatic source detection) | `@source not "../docs";` (and other non-source folders) — verify the CSS output is unchanged or only loses classes no template uses | Small | Adding a Tailwind utility name as plain text in a doc no longer changes the CSS hash | VERIFIED 22 Nov (7c5d7a9; one unused rule .blur dropped; probe doc no longer changes the CSS; 154 e2e unchanged) |

## Addendum — found in the staging journeys (22 Nov 2026)

Open total becomes **58** (ACC-011 verified; ACC-017 and ACC-018 added, both Low).

| ID | Sev | Pri | Title | Evidence | Location | Fix | Complexity | Acceptance | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ACC-017 | Low | 3 | Team form path shows garbled separators ("Organization â€¦ CRM â€¦") | Staging journey J5 screenshot; the SCSS source itself holds mis-encoded text since `f696720` (26 Sep) and the production CSS ships it | `src/styles/_workspace.scss:3332` (`content: 'â€؛'`), `:3347` (`content: 'â€¹'`) | Restore the intended `›` / `‹` (or the `\203A` / `\2039` escapes) | Small | Path reads "Organization › CRM › …" in EN and the mirrored form in AR (visual check of the team form) | NOT_STARTED |
| ACC-018 | Low | 4 | Company picker shows the raw status ("Active") untranslated in Arabic | Staging journey J8 screenshot (Arabic picker) | `features/auth/pages/select-company/select-company.page.ts:96` (`{{ company.status }}`) | Map known statuses to translation keys, fall back to the raw value | Small | Arabic picker shows the Arabic status | NOT_STARTED |

Observation O-8 (no task): on staging, signing in as the limited QA member and as a newly onboarded owner hands off to CRM's local dev host (`dev.crm.brooch.sa:4200`) — the login / completion response carries that redirect. Expected for the dev setup; Account pages stay reachable with the same session.
