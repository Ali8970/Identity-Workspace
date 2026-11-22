# Performance optimization checklist — Brooch Account

Created 21 Nov 2026. Every performance task for the Account SPA, with evidence and acceptance
criteria. IDs match [IMPROVEMENT_MASTER_CHECKLIST.md](IMPROVEMENT_MASTER_CHECKLIST.md); order and
phases are in [IMPROVEMENT_ROADMAP.md](IMPROVEMENT_ROADMAP.md); measurements are in
[FINAL_DEEP_PERFORMANCE_AUDIT.md](FINAL_DEEP_PERFORMANCE_AUDIT.md).

Earlier performance notes (`PERFORMANCE_AUDIT.md`, 20 Nov) had one untracked item — "Account page
calls `GET /me/companies` twice" — which is now **PERF-04**. Its "NOT TESTED" rows (memory, large
data) were measured on 21 Nov and became **PERF-06** (large data) and a clean result (memory).

Every change that alters the API request order or timing (PERF-01, 03, 04, 05, 13, 15) changes
observable behaviour and needs your approval for that change.

---

### PERF-01 — Mobile LCP 4.2–5.2 s on public pages — Medium, priority 3

- **Evidence (Lighthouse 12.6.0, production build, local HTTPS host with brotli, default mobile =
  simulated slow 4G + 4× CPU):** `/login` three runs: LCP 5,196 / 4,779 / 4,206 ms, TBT 680 / 640 /
  329 ms, score 64 / 66 / 78. `/register` LCP 4,079 ms; `/forgot-password` 4,671 ms. Desktop LCP
  1.1–1.5 s (scores 95–98). CLS 0.000 everywhere. LCP phases on `/login`: TTFB 856 ms, **render
  delay 3,923 ms**. Lighthouse warned the host CPU is slower than its calibration, so TBT is likely
  overstated; LCP ordering is not affected by that.
- **Root cause — three serial steps before the form can paint:**
  1. `main.js` (88 KB brotli) downloads alongside 122 KB of fonts (PERF-02) — ends at 2.17 s.
  2. App initializer (`app.config.ts:52-78`) then fetches `/i18n/en.json` (starts 2.26 s; it
     cannot start earlier because the language and loader live in `main.js`) in parallel with
     `/me` → `/me/companies` (PERF-03).
  3. Only after the initializer resolves does the router fetch the route chunks: `login` +
     the shared forms chunk (17 KB) + 3 small chunks (start 3.05 s).
- **Recommended solution (in order of value / risk):**
  1. Let the inline script in `index.html` (it already knows the language) add
     `<link rel="preload" href="/i18n/{lang}.json" as="fetch" crossorigin>`. The translation
     loader must then fetch in a way the browser can match to the preload (verify in DevTools that
     the preload is used, not downloaded twice — `provideHttpClient(withFetch())` may be required).
  2. Start the current route's lazy chunk in parallel with the initializer (for example, a
     `withPreloading` strategy is not enough — it runs after navigation; instead trigger the
     route's `loadComponent()` for the initial URL inside the initializer without awaiting it).
  3. PERF-02 (fonts) frees bandwidth for `main.js`.
- **Expected impact:** removes most of one serial step (~0.6–0.9 s of simulated mobile LCP);
  estimate only, confirm by measurement.
- **Risks:** double download if the preload does not match; language-switch must still work.
- **Dependencies:** QA-01 (visual check of the boot), PERF-02 optional.
- **Complexity:** Medium.
- **Acceptance:** median of 3 Lighthouse mobile runs on `/login` LCP < 3.0 s with CLS 0; no
  duplicate `/i18n/*.json` request in the network log; visual suite green.
- **Status:** NOT_STARTED.

### PERF-06 — Lists render every row (no paging or virtualisation) — Medium, priority 3

- **Evidence (production build, Chromium, desktop CPU, no throttling, API mocked with generated
  members):**

  | Members | Full render after clicking Members | Elements | Long tasks during render | Search + Apply |
  | --- | --- | --- | --- | --- |
  | 100 | 493 ms | 2,319 | 56, 68 ms | 38 ms |
  | 1,000 | 671 ms | 21,500 | 226, **586** ms | 215 ms (81 ms task) |
  | 5,000 | 1,561 ms | 106,756 | **1,100, 2,037** ms | 491 ms (233 ms task) |

  On a mid-range phone (≈4× slower) the 1,000-member case means a ~2 s frozen page.
- **Location:** `members.page.ts:179` (`@for` over `visibleMembers()`), `roles.page.ts:248`,
  `teams.page.ts:196`; the API (`GET /memberships`, `/roles`, `/teams/tree`) has no paging.
- **Current impact:** none today — staging companies have ≤ 4 members, 15 roles, 8 teams.
- **Recommended solution:** first agree the expected maximum company size with product. If it can
  exceed a few hundred: server-side paging + search (backend contract change) or client-side
  pagination of the already-loaded list (FE only, behaviour change → approval).
- **Dependencies:** product sizing decision; backend if server paging.
- **Complexity:** Medium (client pagination) to Large (server paging).
- **Acceptance:** 1,000-member mocked run shows no long task > 200 ms on desktop and < 2,000
  elements in the table.
- **Status:** NOT_STARTED (needs expected tenant size).

### PERF-02 — Fonts are 42% of first-load bytes — Low, priority 4

- **Evidence:** 3 × Somar Sans woff2 (40.1–40.9 KB each, 122 KB of 290 KB) requested at 272 ms in
  parallel with `main.js` on every public page (Lighthouse network log). `src/tailwind.css:291-313`,
  `font-display: swap` (no CLS measured).
- **Solution:** split each face by `unicode-range` (Latin / Arabic) so English pages fetch only
  Latin glyphs, or ship one variable font; check whether SemiBold (600) can map to Bold.
- **Risk:** visual change if weights merge (approval). **Complexity:** Small.
- **Acceptance:** English `/login` loads ≤ 60 KB of fonts; visual suite green.
- **Status:** NOT_STARTED.

### PERF-03 — `/me` and `/me/companies` are sequential on every full load — Low, priority 4

- **Location:** `core/auth/session.store.ts:93-100` (`switchMap` from `me()` to `companies()`).
- **Impact:** one extra round trip (CORS preflight + request; the code comment in `app.config.ts`
  measures `/me` at ~140 ms) on the critical path of every signed-in page load.
- **Solution:** start both together; ignore the companies failure as today. Anonymous visitors
  then send one extra (silent) 401. Changes the request sequence → approval.
- **Complexity:** Small. **Acceptance:** network log shows both requests starting together;
  `auth.guards.spec` / session tests green.
- **Status:** NOT_STARTED.

### PERF-04 — Account page re-fetches `/me/companies` — Low, priority 3

- **Evidence:** mocked run, full load of `/account`: `GET /me, GET /me/companies x2, GET /me/sessions`.
  On "switch company" from Account: `session.switchCompany()` refreshes `/me` + `/me/companies`,
  the resource re-loads because its key changed, and `account.page.ts:302` calls `reload()` again.
- **Location:** `features/workspace/services/account.service.ts:13-18`,
  `account.page.ts:226-233, 298-302`.
- **Solution:** take companies from `SessionStore.companies()` and load only `/me/sessions`; drop
  the explicit `reload()` after a switch.
- **Complexity:** Small. **Acceptance:** one `/me/companies` per Account load and per switch.
- **Status:** NOT_STARTED.

### PERF-05 — Members loads Roles and Teams up front — Low, priority 4

- **Evidence:** mocked full load of `/members`: `/me, /me/companies, /memberships, /roles,
  /teams/tree`. The teams tree is used only by the invite dialog.
- **Location:** `members.page.ts:677-681`. Linked to REL-02 (a failed lookup fails the page).
- **Solution:** load `/teams/tree` when the invite dialog opens; keep `/roles` for the filter but
  make its failure non-fatal.
- **Complexity:** Small. **Acceptance:** `/members` first load makes 3 API calls after boot;
  invite dialog still shows teams.
- **Status:** NOT_STARTED.

### PERF-07 — Initial bundle 1.6 kB under the warning budget — Low, priority 4

- **Evidence:** `ng build` 21 Nov: initial 498.38 kB raw / 113.27 kB transfer (main 336.30 kB,
  styles 162.08 kB) against `maximumWarning: 500kB` (`angular.json`). Same as 20 Nov. `main.js`
  composition: `@angular/core` 181.7 kB, `@angular/router` 98.3 kB, `@angular/common` 32.9 kB,
  `rxjs` 22.7 kB, `@ngx-translate/core` 19.2 kB, app code ~38 kB. Lighthouse "unused JS" 29 KB
  (framework).
- **Realistic options:** the framework share cannot get smaller. The CSS half can (PERF-08). Agree a
  budget policy: either keep 500 kB as the alarm and treat the next warning as a review trigger, or
  set separate budgets for `main` JS and global CSS.
- **Complexity:** Small. **Acceptance:** budget decision recorded; build passes without warnings.
- **Status:** NOT_STARTED.

### PERF-08 — Global CSS 162 kB raw, 95 kB legacy SCSS — Low, priority 5

- **Evidence:** stats: `src/styles.scss` 95.3 kB + `src/tailwind.css` 63.0 kB in one stylesheet;
  critical CSS is inlined and the rest loads non-blocking (no render-blocking resources in
  Lighthouse). Mobile "Style & Layout" 302 ms.
- **Solution:** part of the agreed Tailwind-only migration (move `_auth`, `_shell`,
  `_workspace`, `_components`, `_loading` partials to Tailwind utilities, delete unused rules).
- **Complexity:** Large. **Acceptance:** global CSS ≤ 100 kB raw; visual suite green.
- **Status:** NOT_STARTED.

### PERF-09 — Multi-select global listeners live while closed — Low, priority 5

- **Location:** `shared/ui/multi-select/multi-select.ts:116-128` — each instance adds
  `pointerdown` (capture) on `document`, `resize` and `scroll` (capture, not passive) on `window`
  for its whole life; handlers return early when closed. The scroll handler reads layout
  (`getBoundingClientRect`) on every scroll event while open, without `requestAnimationFrame`.
- **Measured:** no listener leak (listener count stable over 150 navigations).
- **Solution:** add the listeners in `openPanel()`, remove them in `close()`; mark scroll/resize
  `passive: true`; throttle repositioning to one per frame.
- **Complexity:** Small. **Acceptance:** with all panels closed, `getEventListeners(window)` shows
  no multi-select listeners; panel still follows scroll; visual suite green.
- **Status:** NOT_STARTED.

### PERF-10 — Shell `matchMedia` on every resize event — Low, priority 5

- **Location:** `shared/layouts/shell-layout.ts:34` (`(window:resize)`), `:249-255`.
- **Solution:** one `MediaQueryList` with a `change` listener (removed on destroy).
- **Complexity:** Small. **Acceptance:** sidebar behaviour identical at the breakpoint.
- **Status:** NOT_STARTED.

### PERF-11 — Manual `ApplicationRef.tick()` in a zoneless app — Low, priority 5

- **Location:** `core/error/global-error.service.ts:89-91` (called on show, clear and every second
  of a rate-limit countdown), `core/i18n/language.service.ts:79`, `shared/layouts/shell-layout.ts:214`.
- **Root cause:** signal writes already schedule change detection; an explicit `tick()` forces an
  extra synchronous pass over the whole tree, and throws "ApplicationRef.tick is called
  recursively" if ever reached during a check.
- **Solution:** remove the calls after confirming each view reads the state through signals
  (ngx-translate's pipe already reacts to `use()`).
- **Complexity:** Small. **Acceptance:** banner countdown, language switch and bfcache restore
  still update the view (unit + visual).
- **Status:** NOT_STARTED.

### PERF-12 — Permission tree recomputation per check — Low, priority 5

- **Location:** `features/workspace/pages/roles/role-permission-tree.ts:138-206` (template calls
  `moduleSelection()`, `moduleGrantable()`, `selectedIn()`, `entryState()` per module, resource and
  entry), implementations at `:425-453` (each filters arrays).
- **Impact:** negligible at today's catalogue size; grows as O(keys) per check, on every checkbox.
- **Solution:** one `computed` map `{ module/resource → { grantable, selected, state } }`.
- **Complexity:** Small. **Acceptance:** same UI; unit test of the map.
- **Status:** NOT_STARTED.

### PERF-13 — Manager candidates: three sequential calls — Low, priority 5

- **Location:** `features/workspace/services/teams.service.ts:45-68` — `GET /roles?applicationKey`
  → `GET /roles/{owner}/memberships` → `GET /memberships`; the last does not depend on the others.
- **Solution:** run `/memberships` in parallel (`forkJoin`) with the roles chain.
- **Complexity:** Small. **Acceptance:** network log shows two parallel branches; same candidates.
- **Status:** NOT_STARTED.

### PERF-15 — CSRF token priming — Low, priority 5

- **Location:** `core/interceptors/csrf.interceptor.ts:72-77` (each unsafe request without a token
  calls `csrf.prime()` — two writes at once make two `GET /auth/csrf`); `session.store.ts:105`
  (every `refresh()`, including boot, drops the token, so the first write of every page load pays
  an extra round trip).
- **Solution:** share one in-flight prime; confirm with the backend whether the token must change
  after `/me` (it must after login / company selection, which already prime).
- **Complexity:** Small. **Acceptance:** concurrent writes → one `/auth/csrf`.
- **Status:** NOT_STARTED.

### PERF-14 — No cross-page caching of lookups — Info, priority 6

- **Evidence:** one sidebar cycle (mocked): `/memberships, /roles x2, /teams/tree x2,
  /permissions, /me/access, /me/companies, /me/sessions` — each page reloads on every visit.
- **Assessment:** keeping admin data fresh is a reasonable choice; no measured user impact.
- **Recommendation:** no change unless real-backend timing shows navigation latency; if so, a
  small store with invalidation on writes and on company switch.
- **Status:** NOT_STARTED (decision).
