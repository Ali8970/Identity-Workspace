# Production readiness report — Brooch Account

**Verdict: NOT READY FOR PRODUCTION**

Audit of `stg` @ d37131a against staging, 20 Nov 2026. Evidence in `docs/qa/` and `docs/qa/evidence/` (124 screenshots).

## Figures

| # | Item | Value |
| --- | --- | --- |
| 1 | Features identified | 13 (sign in, register, forgot/reset, set password, company picker & switch, onboarding, payment, applications, members, roles, organization, my access, account/sessions) |
| 2 | Features audited | 13 (organization partly: archive not executed) |
| 3 | Test cases | 69 executed + 8 areas listed as not tested |
| 4 | Passed | 44 |
| 5 | Failed | 24 |
| 6 | Blocked | 0 |
| 7 | Not tested | 1 case (team archive) + 8 areas (declined card, subscription limits, real session expiry, login intent, #2367, workspace in Arabic / all viewports, axe scan, large data) |
| 8 | APIs identified / exercised | 46 routes in `api-routes.ts` (+ Moyasar tokens); 35 exercised; 11 not exercised (listed in API_TEST_REPORT.md) |
| 9 | Unit tests | 175 / 175 pass (22 files); real coverage low — 72 of 129 source files never loaded by a test |
| 10 | E2E tests | Existing suite is mocked only; audit ran real-backend journeys instead (above) |
| 11 | Regression | Not applicable yet — no fix applied (waiting for approval) |
| 12 | Critical bugs | 0 |
| 13 | High bugs | 2 — #3112, #3115 |
| 14 | Medium bugs | 10 — #3119, #3105, #3106, #3108, #3109, #3110, #3111, #3114, #3116, #3118 |
| 15 | Low bugs | 3 — #3107, #3113, #3117 |
| 16 | Azure DevOps IDs | #3105 – #3119 (15 bugs), each with screenshots and a screen recording |
| 17 | Assigned to you | 15 / 15 (Ali Ali, verified by read-back) |
| 18 | Unresolved | All 15 open (state New) |
| 19 | Blockers | Production API configuration missing (O-7) |

## Why not ready

1. **Payment confirmation is broken (#3112, High).** Every paying customer is dropped on a bare sign-in page right after being charged.
2. **Admin pages freeze on any load failure (#3115, High).** Roles and Organization stay on placeholders forever on 403 / 500 / offline; Members shows invented zeros.
3. **Your validation rule fails on 7 forms** (#3105, #3106, #3108, #3110, #3111) — including sign in, register, set password, onboarding and the card form.
4. **Security policy**: passwords capped at 16 characters (#3109); session list shows dead sessions (#3114); acting user silently signed out after a manager change (#3118).
5. **Release configuration**: the production build points at the staging API and the repo has no production environment.
6. **Test safety net**: unit coverage misses the largest features; no real-backend E2E exists.

## What is solid

Session handling (cookie, CSRF, sign-out this device/all, company switch), server-side authorization, anti-enumeration, link single-use, card data never touching Brooch, subscription amounts and periods, every stat card's arithmetic (unfiltered), invite / role / team forms' validation, responsive auth pages, Arabic RTL on auth pages.

## Test data left on staging (kept for retesting fixes)

Companies TNT-000099 "ACC QA Owner Co 11201327" (trial) and TNT-000100 "ACC QA Paid Co 11201334" (Growth, Moyasar test payment); users `acc-qa-owner-11201327@example.com`, `acc-qa-owner2-11201334@example.com`, `acc-qa-member-11201343@example.com`, removed `acc-qa-remove-11201344@example.com`; roles QA_ROLE_201359, QA_DUPQA_ROLE_201359; teams "QA Team 201403", "QA Team C 1418", "QA Team R …". Added for the bug recordings: companies "ACC QA Free …" (owner `acc-qa-free3-…@example.com`, CRM free trial) and "ACC QA Paid …" (owner `acc-qa-paid4-…@example.com`, Growth paid in test mode). Companies cannot be deleted from Account — removal needs Administration or the backend team.
