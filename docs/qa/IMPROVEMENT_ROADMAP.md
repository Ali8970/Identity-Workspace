# Improvement roadmap — Brooch Account

Created 21 Nov 2026 from [IMPROVEMENT_MASTER_CHECKLIST.md](IMPROVEMENT_MASTER_CHECKLIST.md),
which holds the detail for every ID. It covers everything still open: the 15 bugs and the
observations from the 20 Nov QA audit, and everything this final audit found.

**Nothing in this roadmap is implemented without your approval for that specific change.** Fixes
go one at a time in a separate local QA branch, nothing is pushed, and each has a failing test
first and a full re-check after.

## Production blockers

| ID | Why it blocks | Owner |
| --- | --- | --- |
| ACC-008 (#3112, High) | Every paying customer lands on a bare sign-in page right after being charged | FE |
| ACC-011 (#3115, High, scope extended) | Six pages freeze forever on any load failure | FE |
| O-7 | Production build talks to the staging API; no production configuration | DevOps + FE |
| SEC-01 (Medium) | Card data is typed into a page whose host allows scripts from anywhere; needed for a production launch with card payments (PCI DSS 6.4.3 / 11.6.1) | Infra + FE |

Not blockers, but should ship before or with the first production release: the Medium functional
bugs in Phase 2 (they affect sign-in, sign-up, password set-up and payment forms).

## Phases

### Phase 0 — Safety net (do first; enables every later phase)

| Order | ID | Task | Depends on | Complexity |
| --- | --- | --- | --- | --- |
| 0.1 | QA-02 | Lint green: ignore generated folders, fix 5 `inject-at-top` warnings | – | Small |
| 0.2 | QA-04 | Declare (or remove) the coverage provider | – | Small |
| 0.3 | QA-01 | Re-baseline the visual / E2E suite after reviewing every diff; fix the catalogue-order assertion | 0.1 | Medium |
| 0.4 | QA-03 | Repair `check:app-shell` | – | Small |

Why first: your rule is "baseline before and after every change". Today the visual suite fails
111/114 and lint fails, so a regression introduced by a fix could not be detected. Independent of
all product code; no behaviour change.

### Phase 1 — Release blockers

| Order | ID | Task | Depends on | Complexity |
| --- | --- | --- | --- | --- |
| 1.1 | ACC-011 | Error state instead of freeze on Roles, Teams, Members, **Account, My Access, Onboarding**; 403 → access message (O-6) | Phase 0 | Small–Medium |
| 1.2 | ACC-008 | Confirmation after payment when the server ends the session (treat `Paid` + 401 as success hand-off) | Phase 0 | Medium |
| 1.3 | O-7 | Production environment + build configuration | Production API URL from DevOps | Small |
| 1.4 | SEC-01 | Strict CSP: Report-Only on staging, then enforce; `autoCsp` hashes for inline scripts | Infra; O-7 for production hosts | Medium |

1.1 and 1.2 are independent of each other. 1.3 and 1.4 need DevOps; the FE part of 1.4
(`autoCsp`, policy text) can be prepared before.

### Phase 2 — Medium functional bugs and verification

| Order | ID | Task | Depends on |
| --- | --- | --- | --- |
| 2.1 | ACC-001 | Field messages on the five auth forms | Phase 0 |
| 2.2 | ACC-006 | Password rules shown and validated on set / reset password | 2.1 (same pattern); ACC-005 decision on max length |
| 2.3 | ACC-004 | Field messages on onboarding company step | 2.1 |
| 2.4 | ACC-007 | Card form validation (Luhn, expiry, CVC slot, provider errors) | 2.1 |
| 2.5 | ACC-002 | Register length limits + server field errors | 2.1; O-4 decision |
| 2.6 | ACC-012 | Members stat cards from the unfiltered total | – |
| 2.7 | ACC-015 | Row actions by membership status | – |
| 2.8 | REL-02 | Verify with a `memberships.read`-only role; make lookups non-fatal | ACC-011 |
| 2.9 | ACC-014 | Warn before self-manager change; handle session end | Backend change |
| — | ACC-005, ACC-010 | Backend fixes (track only) | Backend team |

### Phase 3 — Measurable performance

| Order | ID | Task | Depends on | Approval note |
| --- | --- | --- | --- | --- |
| 3.1 | PERF-04 | Account: no duplicate `/me/companies` | – | request list changes |
| 3.2 | PERF-05 | Members: teams tree only when inviting | REL-02 | request list changes |
| 3.3 | PERF-13 | Manager candidates in parallel | – | request order changes |
| 3.4 | PERF-15 | One shared CSRF prime | – | request count changes |
| 3.5 | PERF-01 | Break the boot waterfall (preload translations, start route chunk early) | Phase 0 | boot sequence changes |
| 3.6 | PERF-02 | Font subsetting | QA-01 | visual check |
| 3.7 | PERF-06 | Paging / virtualisation for large companies | **Product decision on max size**; backend if server paging | behaviour change |
| 3.8 | PERF-03 | `/me` ∥ `/me/companies` | – | request order changes |

The Provider Edit Form task (PEF-01) does not apply to this repository — see
[PROVIDER_EDIT_FORM_PERFORMANCE_INVESTIGATION.md](PROVIDER_EDIT_FORM_PERFORMANCE_INVESTIGATION.md).

### Phase 4 — Security hardening (Low)

| Order | ID | Task | Owner |
| --- | --- | --- | --- |
| 4.1 | SEC-04 | Origin-based API matching in interceptors | FE |
| 4.2 | SEC-06 | Encode path parameters | FE |
| 4.3 | SEC-05 | Allow-list for SSO / completion / launch URLs (decision) | FE |
| 4.4 | SEC-07 | Failed sign-out behaviour (decision) | FE |
| 4.5 | SEC-09 | Clear checkout breadcrumb on sign-out | FE |
| 4.6 | SEC-02 | Referrer-Policy header | Infra |
| 4.7 | SEC-03 | `Secure` antiforgery cookie, single HSTS, confirm `brooch_sid` flags | Backend |
| 4.8 | SEC-10 | Minor dependency updates | FE |

### Phase 5 — Formatting

| Order | ID | Task | Depends on |
| --- | --- | --- | --- |
| 5.1 | FMT-01 | `.gitattributes` (LF) + renormalize commit; `.prettierrc` `endOfLine`; `.prettierignore`; `format` / `format:check` scripts | QA-02 |
| 5.2 | FMT-01 | One formatting-only commit (≈60 `src` files + docs/config), listed in `.git-blame-ignore-revs` | 5.1, QA-01, no open branches |
| 5.3 | FMT-01 / QA-07 | Optional pre-commit (`lint-staged`) and CI `format:check` | 5.2 |

Low priority: no runtime effect. Its timing matters more than its rank — it must not be mixed with
fixes, so do 5.2 at a quiet moment (it can be pulled forward to right after Phase 0 if no fix
branch is open; 5.1 is zero-diff and can go any time).

### Phase 6 — Quality, low-impact optimisation, decisions

PERF-07 (budget policy), PERF-08 (CSS migration), PERF-09, PERF-10, PERF-11, PERF-12, PERF-14
(decision), QA-05 (coverage — continuous with every fix), QA-06 (Signal Forms in the filter bar),
QA-07 (CI), SEC-08 (cross-tab sync decision), ACC-003, ACC-009, ACC-013 (Low bugs), product
decisions O-1, O-2, O-3, O-4, O-5.

## Dependency map (short)

```
Phase 0 (QA-02 → QA-01, QA-04, QA-03) ──► every code change
ACC-011 ──► REL-02 ──► PERF-05
ACC-001 ──► ACC-006, ACC-004, ACC-007, ACC-002
O-7 ──► SEC-01 (production) ; DevOps ──► SEC-01, SEC-02
Backend ──► ACC-005, ACC-010, ACC-014, SEC-03, (PERF-06 if server paging)
Product ──► PERF-06 sizing, O-1, O-4 (→ ACC-002), SEC-05, SEC-07, SEC-08, PERF-14
QA-02 + QA-01 ──► FMT-01
```

## Recommended next phase

**Phase 0**, starting with QA-02 (lint) and QA-01 (re-baseline after reviewing the visual diffs).
None of it changes the product, and without it no fix in Phase 1 can be shown to be
regression-free. Then Phase 1.1 (ACC-011), then 1.2 (ACC-008).

## Counts

55 open items (+ PEF-01 not applicable): High 2, Medium 17, Low 27, Info 9. 16 wait on someone
outside the front end — backend 5 (ACC-005, ACC-010, ACC-014, SEC-03, O-2), infrastructure 3
(SEC-01 hosting part, SEC-02, O-7), product decision 8 (O-1, O-3, O-4, PERF-06 sizing, PERF-14,
SEC-05, SEC-07, SEC-08). The other 39 can be done by the front end once approved.

## Addendum — 21 Nov 2026 (Phase 0 run)

- **ACC-016** (Low) joins Phase 2 after ACC-015 (dark-theme heading on Applications).
- **QA-08** (Low) joins Phase 0 (keeps doc edits from changing the build); needs approval because
  it changes the Tailwind configuration.
