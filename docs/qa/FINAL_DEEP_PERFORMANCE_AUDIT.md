# Final deep performance audit — Brooch Account

**Date:** 21 Nov 2026 · **Code:** branch `stg` @ `d37131a` (Angular 22.3.0, zoneless, no SSR),
working tree unchanged · **Auditor:** independent re-check of the 20 Nov QA audit.

**Result: PASS WITH WARNINGS.** No Critical or High performance issue. Desktop is fast; mobile
first paint of the form is slow under Lighthouse's simulated slow-4G profile (PERF-01, Medium);
lists will not scale to large companies (PERF-06, Medium, no impact at today's sizes); twelve Low
items. Signed-in pages were measured with the E2E API mocks, not against the real backend.

## 1. Method and limits

| What | How | Limit |
| --- | --- | --- |
| Build | `ng build --stats-json` (production configuration) | – |
| Bundle composition | esbuild stats (`dist/brooch-account/browser-stats.json`) | – |
| Lighthouse | 12.6.0 CLI, Chrome headless, against the production build served over local HTTPS (`dev.account.brooch.sa:4301`, brotli, immutable caching for hashed files) | Staging CORS only allows `:4300` (occupied by your dev server), so `/me` failed as for an anonymous visitor. **Only public pages were Lighthouse-tested.** Lighthouse warned the host CPU is slower than its calibration (TBT likely overstated). |
| Signed-in pages | Playwright + Chrome on the production build, API answered by `e2e/api-mocks.ts` (session mode `active`) | Mocked data and zero network latency: request lists and DOM/memory figures are real, timings are not real-world |
| Memory | CDP: forced GC, `Runtime.getHeapUsage`, `Memory.getDOMCounters` | – |
| Large data | Generated 100 / 1,000 / 5,000 members through the mock | – |
| Real backend | Not used in this audit (no staging credentials in this session) | 20 Nov dev-server timings remain the only real-backend figures |

A first Lighthouse pass was discarded: my local static server served `index.html` for every path,
so those numbers were invalid. All figures below come from the corrected server (verified:
`main-U5ZFIG5X.js` served as 89,970 bytes brotli, matching the build's estimate).

## 2. Build and bundle

| Item | 20 Nov | 21 Nov | Change |
| --- | --- | --- | --- |
| Initial total | 498.38 kB raw / 113.27 kB transfer | **498.38 kB / 113.27 kB** | none |
| `main` JS | – | 336.30 kB / 89.97 kB | – |
| Global CSS | – | 162.08 kB / 23.30 kB | – |
| Largest lazy chunks | roles 79 kB, members 75 kB, teams 74 kB | roles-page 78.61 kB, members-page 74.51 kB, teams-page 74.35 kB, shared forms chunk 71.26 kB | none |
| Build | 9.7 s, no warnings | 41.5 s, no warnings (machine under load) | – |
| Budget | warn 500 kB / error 1 MB | 1.6 kB headroom (**PERF-07**) | – |

`main.js` composition: `@angular/core` 181.7 kB, `@angular/router` 98.3 kB, `@angular/common`
32.9 kB, `rxjs` 22.7 kB, `@ngx-translate/core` 19.2 kB, `@angular/platform-browser` 15.2 kB, app
code ≈ 38 kB. Everything app-level is lazy per route. The 71 kB shared chunk is `@angular/forms`
(forms 36 kB + validation 32 kB + signals 17 kB), loaded by the first form page (login). Signal
Forms itself imports `@angular/forms`, so dropping the remaining Reactive Forms use (QA-06) would
not make it smaller.

CSS: `styles.scss` 95.3 kB + `tailwind.css` 63.0 kB; critical CSS is inlined in `index.html` and
the rest loads non-blocking (**PERF-08**). Fonts: 3 × ~40 KB woff2, `font-display: swap`
(**PERF-02**). Translations: `en.json` 51.9 kB, `ar.json` 65.9 kB raw (11.2 KB brotli for en), one
language fetched. No source maps, no images over 13 KB, no third-party scripts, no icon or date
library.

**Realistic vs not:** the framework part of `main` cannot get meaningfully smaller; removing
ngx-translate is not realistic. Worth doing: CSS migration (PERF-08), font subsetting (PERF-02),
breaking the boot waterfall (PERF-01).

## 3. Lighthouse (production build, public routes)

| Route | Form factor | Score | FCP | LCP | TBT | CLS | SI | Requests | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| /login run 1 | mobile | 64 | 1,250 | 5,196 | 680 | 0.000 | 2,207 | 15 | 290 KB |
| /login run 2 | mobile | 66 | 1,175 | 4,779 | 640 | 0.000 | 2,340 | 15 | 290 KB |
| /login run 3 | mobile | 78 | 1,072 | 4,206 | 329 | 0.000 | 1,756 | 15 | 290 KB |
| /login | desktop | 95 | 400 | 1,522 | 0 | 0.000 | 613 | 15 | 290 KB |
| /register | mobile | 79 | 1,009 | 4,079 | 335 | 0.000 | 2,255 | 14 | 289 KB |
| /register | desktop | 96 | 384 | 1,457 | 0 | 0.000 | 670 | 14 | 289 KB |
| /forgot-password | mobile | 70 | 985 | 4,671 | 522 | 0.000 | 1,769 | 15 | 288 KB |
| /forgot-password | desktop | 98 | 323 | 1,136 | 0 | 0.000 | 538 | 15 | 288 KB |
| /members (anonymous → /login) | mobile | 75 | 3,109 | 4,247 | 229 | 0.001 | 3,109 | 15 | 290 KB |
| /members (anonymous → /login) | desktop | 92 | 1,070 | 1,361 | 0 | 0.001 | 1,760 | 15 | 290 KB |

Times in ms. DOM 72–102 elements. Audits passing: no render-blocking resources, text compression,
long cache TTL, no legacy / duplicated JS, no unused CSS. Unused JS 29 KB (framework).

**Mobile `/login` breakdown (run 2):** LCP element = the "Create account" line of the form;
TTFB 856 ms, **render delay 3,923 ms**. Waterfall: `main.js` 225 → 2,172 ms (with 3 fonts
272 → 3,007 ms competing); `/i18n/en.json` 2,261 → 2,996 ms and `/me` 2,272 ms; route chunks
3,045 → 3,408 ms. Long tasks: 226 ms and 199 ms in `main`, 189 ms in the login chunk.
Main thread 1,786 ms: script evaluation 688, other 736, style & layout 302.

The pre-boot shell in `index.html` paints the hero on auth routes (FCP ~1 s on mobile) but is
removed on every other route (`index.html:133-136`), which is why anonymous `/members` has FCP
3.1 s: nothing paints until Angular boots and redirects. Signed-in visitors opening a workspace URL
also see a blank page until `main.js` → `/i18n` ∥ (`/me` → `/me/companies`) → shell chunk → page
chunk → page API calls. Not Lighthouse-measured (needs a session).

## 4. Signed-in pages (mocked API, production build, 1366 × 900)

**Full load — API calls in order:**

| Route | API calls | Elements | JS listeners |
| --- | --- | --- | --- |
| /applications | /me, /me/companies | 761 | 39 |
| /members | /me, /me/companies, /memberships, /roles, /teams/tree | 594 | 45 |
| /roles | /me, /me/companies, /roles, /permissions | 533 | 36 |
| /teams | /me, /me/companies, /teams/tree | 436 | 33 |
| /my-access | /me, /me/companies, /me/access | 451 | 28 |
| /account | /me, **/me/companies ×2**, /me/sessions | 453 | 31 |

No page error. Duplicate: Account (**PERF-04**). Up-front lookups: Members (**PERF-05**).

**Navigation (25 sidebar cycles = 150 in-app navigations):** each cycle reads `/memberships,
/roles ×2, /teams/tree ×2, /permissions, /me/access, /me/companies, /me/sessions` (no caching
between pages — **PERF-14**); 225 calls total, no duplicates inside a page. After forced GC:

| Point | Heap | DOM nodes | Listeners |
| --- | --- | --- | --- |
| start | 3,417 KB | 761 | 39 |
| cycle 1 | 6,235 KB | 788 | 52 |
| cycle 10 | 7,687 KB | 788 | 52 |
| cycle 25 | 8,008 KB | 788 | 52 |

Nodes and listeners flat after the first visit of each page; heap growth shrinking (+1,452 KB over
9 cycles, then +321 KB over 15) — warm-up, not a leak.

**Large member lists:** see **PERF-06** — 1,000 members: 21,500 elements, long tasks 226 + 586 ms;
5,000: 106,756 elements, long tasks 1,100 + 2,037 ms; search + apply 215 / 491 ms.

## 5. Public routes — memory over navigation (no backend needed)

120 cycles of `/login → /register → /login → /forgot-password → /login` (480 navigations):
heap 3,255 → 3,968 (1) → 5,116 (30) → 5,700 (60) → 5,912 (90) → 6,014 KB (120); DOM nodes 166 and
listeners 15 throughout; each route chunk downloaded once; one `/me` probe for the whole run.
Increments get smaller (+584, +212, +102 KB) — plateau, no leak.

## 6. Code review — rendering and change detection

- Zoneless + default OnPush (Angular 22); no `ChangeDetectorRef` misuse; no `*ngIf` / `*ngFor` /
  `ngClass`; every `@for` has a stable `track` (ids or keys; skeleton placeholders track the
  index value — fine). The `@for (current of [screen()]; track current)` in
  `payment-result.page.ts:193` deliberately re-creates the result view on state change.
- Template method calls are cheap getters except the permission tree (**PERF-12**) and three
  per-application helpers in `member-invite-dialog.ts` (`selectedOwnerRoles(app)`,
  `selectedRolesOf(app)`, `selectedTeamsOf(app)`) — small lists, no action.
- `TranslatePipe` is impure; a 1,000-row members table holds ~8 pipe instances per row. Fine in
  zoneless (checks run only on signal changes) but part of the PERF-06 cost.
- Effects: 8, none feeds a signal loop. `skeletonState` drives timers (appropriate);
  `card-form.ts:242`, `role-form-dialog.ts:847`, `team-form-dialog.ts:629`, `disclosure.ts:57`,
  `shell-layout.ts:194` are DOM / side-effect uses; the two in `onboarding.page.ts:393, 407`
  navigate away and read resources that can be in error (ACC-011 extension).
- Manual `appRef.tick()` in three places (**PERF-11**).

## 7. Event listeners and timers

- Global: shell `document:keydown.escape`, `window:resize` (**PERF-10**), `window:pageshow`;
  login / session-expired `window:pageshow`; select-company `window:pageshow` + `window:focus`
  (resets busy flags only). Multi-select: 3 capture listeners per instance (**PERF-09**).
- Table row actions are plain buttons — no per-row dropdown or document listener; one click does
  not trigger work in other components.
- Timers: payment countdown tickers (1 s, cleared on destroy), payment polling (bounded, cleared),
  toast timers, skeleton timers (cleared), error-banner countdown (cleared). Router-event
  subscriptions in root-level services live for the app's life by design; component ones use
  `takeUntilDestroyed`. `route.queryParamMap.subscribe` in set/reset-password
  (`set-password.page.ts:285`) is completed by the router on destroy.

## 8. HTTP and data loading

- Boot: `/i18n` ∥ (`/me` → `/me/companies`) in the app initializer (`app.config.ts:77`,
  `session.store.ts:93-100`) — **PERF-03**.
- Guards reuse the boot result (no second `/me` per navigation) — verified, one `/me` in 480
  public navigations.
- Lists are re-read on every visit and on company switch (resources keyed on the tenant) —
  correct isolation, no stale cross-tenant data; no `shareReplay` anywhere, so no cached-observable
  leak.
- Obsolete requests are cancelled by `rxResource` (switch semantics) when keys change.
- No retry operator anywhere; the only automatic retry is one CSRF retry on
  `Auth.AntiforgeryFailed` (safe — the server rejected it before acting). Payment polling has
  back-off.
- CSRF priming (**PERF-15**); manager candidates sequential (**PERF-13**).

## 9. Previous performance findings — independent status

| 20 Nov item | 21 Nov status | Evidence |
| --- | --- | --- |
| Bundle 498 kB / 113 kB, lazy chunks | **Verified unchanged** | Build output above |
| Build without warnings | **Verified** | `ng build` 21 Nov |
| `/i18n` and `/me` in parallel at boot | **Verified**, but `/me` → `/me/companies` is still serial (PERF-03) | `app.config.ts:77`, `session.store.ts:95` |
| Account calls `/me/companies` twice ("minor, not filed") | **Still present** → PERF-04 | Mocked request log |
| Payment polling bounded with back-off | **Verified** | `payment-result.page.ts:39-55, 799-829` |
| Memory / long sessions — NOT TESTED | **Now tested**: no leak (public real; signed-in mocked) | §4, §5 |
| Large datasets — NOT TESTED | **Now tested** (mocked): does not scale → PERF-06 | §4 |
| Production build timing — not timed | **Now measured** with Lighthouse (public routes) | §3 |

No performance regression since 20 Nov (same bundle, no code change). Not measured: signed-in
pages against the real backend, Lighthouse on signed-in pages, real devices.

## 10. Remaining performance issues

PERF-01 (Medium), PERF-06 (Medium), PERF-02, 03, 04, 05, 07, 08, 09, 10, 11, 12, 13, 15 (Low),
PERF-14 (Info). Fixes and acceptance criteria: [PERFORMANCE_OPTIMIZATION_CHECKLIST.md](PERFORMANCE_OPTIMIZATION_CHECKLIST.md).
