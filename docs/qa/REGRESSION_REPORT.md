# Regression report — Brooch Account

No fixes have been applied yet: every fix waits for approval, one change at a time, in a separate local QA branch (your standing rule). So there is no regression run after fixes.

Baseline before any fix (20 Nov 2026, `stg` @ d37131a):

| Suite | Result |
| --- | --- |
| Unit tests (`ng test`) | 22 files, 175 tests, all pass |
| Production build | Succeeds, no warnings |
| Existing E2E (mocked) | Not re-run in this session |
| Audit browser journeys (staging) | 69 cases: 44 pass, 24 fail, 1 not tested — see FEATURE_TEST_CASES.md |

When fixes are approved, each one gets: a failing test first, the fix, `ng test`, `ng build`, the related staging journey re-run, and an Azure DevOps update (moved to Resolved / Ready for Test only after the retest passes).

## Behaviour reference — 21 Nov 2026 (Phase 0 done, before any product fix)

Branch `qa/fixes-2026-11` (local, not pushed), commits `04fbdd5` … `d4355b4` on top of
`stg` @ `d37131a`. Only tooling, tests and one injection-order change in `LoginPage`; production
CSS byte-identical (`styles-PITAHAFN.css`), initial bundle 498.38 kB.

| Check | Result | Every later change must keep |
| --- | --- | --- |
| `npm run lint` | exit 0 (0 errors, 0 warnings) | exit 0 |
| `tsc` app + spec | 0 errors | 0 errors |
| `ng test` | 22 files, 175/175; coverage 64.56 % statements | all pass, count never lower |
| `ng build` | no warnings, 498.38 kB / 113.2 kB | no warnings, < 500 kB |
| `npm run check:app-shell` | passes (catches drift: verified with 3 injected changes) | passes |
| Playwright, 154 tests | 154 as expected, 0 unexpected, 0 flaky | same |
| — visual | 110 screenshots re-baselined after reviewing every difference (all from deliberate commits; ACC-016 recorded as is) | 0 unexplained diffs |
| — request order | 10 full loads, 6 sidebar steps, 7 dialogs pinned (detects a dropped call: verified) | identical unless the approved change is about requests |
| — error paths | 7 pages × 403/500/offline: **all 21 freeze** (`ResourceValueError`) — ACC-011, marked `test.fail` | flips to pass only with the ACC-011 fix |
| — memory | nodes 784 and listeners 58 flat over 20 cycles; heap +0.87 MB (limit 3 MB) | flat / under limit |
| Staging journeys (real backend) | **not yet run** — needs a signed-in staging session | – |

## ACC-011 (#3115) — 22 Nov 2026, commit `0f9589a`

| Check | Before | After |
| --- | --- | --- |
| lint / tsc | 0 / 0 | 0 / 0 |
| `ng test` | 175 (22 files) | **197 (26 files)**: +22 (page load-failure ×14, `failureStatus` ×4, `valueOr` ×2, `ErrorPanel` ×2) |
| `ng build` | 498.38 kB, `styles-PITAHAFN` | 498.53 kB (+0.15 kB, shared helper in main), **same CSS file** |
| Playwright | 154 expected (21 as known freezes) | **154 expected, all 21 error paths genuinely pass**, no console errors |
| Visual (110) / request order (18) | – | **unchanged** — normal path identical |
| Staging (limited member, offline reload) | – | **pending** (needs staging session via dev mailbox) |

Behaviour change (approved): on a failed load the six pages show the error panel ("Try again";
for 403 "You don't have access to this page." with no button) and hide their stat cards.

## Staging journeys (real backend) — 22 Nov 2026

Branch `qa/fixes-2026-11` @ `0f9589a` served by `ng serve` at https://dev.account.brooch.sa:4300 against
https://stg.api.brooch.sa; Chrome via Playwright; mails read from the Brooch dev mailbox. QA data only.

| # | Journey | Result |
| --- | --- | --- |
| 1 | Forgot password → reset mail → reset page → sign in (3 QA users) | PASS (owner → `/`, owner2 → `/select-company`, member → handed off to CRM dev host, O-8) |
| 2 | ACC-011: limited member opens Members / Roles / Organization by URL | PASS — real 403s, "You don't have access to this page.", no button; My access / Account / Applications load |
| 3 | ACC-011: owner, API cut mid-session on 5 pages, then "Try again" | PASS — panel with Try again on each; content restored after retry |
| 4 | Applications launcher | PASS (3 openable apps) |
| 5 | Members list, details, edit roles | PASS |
| 6 | Invite member → set-password mail → set password → invitee signs in | PASS (`acc-qa-reg-11220951@example.com`) |
| 7 | Create role (3-step form) | PASS (`QA_REG_11220951`) |
| 8 | Create team | PASS on the Growth company (`QA Reg Team CRM 11220957`); on the trial company the API answers 409 "subscription team limit reached" (plan rule, shown in the banner — ACC-013 pattern). Found **ACC-017** |
| 9 | My access, Account | PASS |
| 10 | Arabic + RTL (members) | PASS (`dir=rtl`) |
| 11 | Sign out this device → protected page → sign-in | PASS |
| 12 | Company picker → workspace → header switcher (2 companies) | PASS. Found **ACC-018** |
| 13 | Register → activation mail → set password → sign in → onboarding company (prefilled) → free plan | PASS up to the hand-off to CRM dev host; trial toast says "Payment successful" (**#3113 still open**) |
| 14 | Paid plan with Moyasar test card + 3-D Secure (run after the ACC-008 fix) | PASS — Growth SAR 1,200 paid in test mode, 3-D Secure emulator "(Y) successful", verify 200 → next read 401 (session ended by activation) → sign-in now shows "Payment successful" (ACC-008 verified) |

Console: no application errors (one harness-only `localStorage` error on the browser's own error page
for the unreachable CRM host).

New QA data on staging: company "ACC QA Reg Trial 11220958" (owner `acc-qa-reg-trial-11220958@example.com`),
member `acc-qa-reg-11220951@example.com` in ACC QA Owner Co, role `QA_REG_11220951`, team
"QA Reg Team CRM 11220957" in ACC QA Paid Co. Passwords of the QA users were reset (session-only).

## QA-08 and ACC-008 — 22 Nov 2026

| Commit | Change | Unit | Playwright | Build | Staging |
| --- | --- | --- | --- | --- | --- |
| `7c5d7a9` QA-08 | Tailwind ignores `docs/` | 197 | 154/154 (110 screenshots unchanged) | CSS 162.08 → 161.87 kB: only the unused `.blur` rule (named only in a QA doc) dropped; new baseline `styles-RBHWWIMA.css` | – |
| `48a138e` ACC-008 (#3112) | Success notice remembered once a verified `Paid` purchase is in flight; cleared on `ProvisioningFailed` | **201** (+4) | 154/154 | CSS unchanged | **PASS** — journey 14 |

Additional QA data: company "ACC QA Reg Paid 11221025" (Growth, Moyasar test payment), owner
`acc-qa-reg-paid-11221025@example.com`.

## Merged into stg — 22 Nov 2026

`qa/fixes-2026-11` (9 commits) merged into `stg` as `cefb78c` and pushed to `brooch-sa/account-client`
(the branch is pushed too). Checks on the exact merged code (tree identical to the tested branch):
lint 0, tsc 0, 201/201 unit, 154/154 Playwright, production build 498.32 kB, app-shell check passed.
Remote `stg` had not moved since `d37131a`, so nothing else was mixed in.

Not released to production, by decision: `prod` is 51 commits behind `stg` (last updated 18 Sep), so
merging into it would also release all stg work since then; and the production build still targets
the staging API (O-7). At the time of the push, https://stg.account.brooch.sa still served the 20 Nov
build — staging needs its deployment run to show the fixes.
