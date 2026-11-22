# Test coverage report — Brooch Account

Measured 20 Nov 2026 on `stg` @ d37131a.

## Unit tests (Vitest via `ng test`, jsdom)

| Item | Result |
| --- | --- |
| Run | `npx ng test --watch=false --coverage` |
| Result | **22 files, 175 tests, all passed** |
| Skipped / focused / todo | None (`.skip`, `.only`, `.todo`, `xit`, `xdescribe` searched in `src/` and `e2e/`) |
| Coverage tooling | `ng test --coverage` failed until `@vitest/coverage-v8@4.1.12` was installed. Installed with `--no-save` (package.json unchanged). **Gap:** the coverage provider is not a dev dependency, so coverage cannot run in CI as committed. |

### Coverage (v8)

| Metric | Reported | Real picture |
| --- | --- | --- |
| Statements | 64.56% | Counted over the **57** files the tests load. **72 of 129** source files are never loaded and are not in the denominator. |
| Branches | 66.28% | same |
| Functions | 45.50% | same |
| Lines | 63.77% | same |

### Not covered at all (no spec, never loaded)

Workspace — the largest and most business-critical code:

- `members.page.ts` (1,142 lines), `member-invite-dialog.ts` (1,044)
- `roles.page.ts` (766), `role-form-dialog.ts` (1,020), `role-permission-tree.ts`, `role-details-dialog.ts`
- `teams.page.ts` (1,188), `team-form-dialog.ts` (756), `team-details-dialog.ts`
- `account.page.ts`, `my-access.page.ts`, `applications.page.ts`
- `roles.service.ts` / `teams.service.ts` business logic only partly reached (23%)

Auth and onboarding:

- `register.page.ts`, `forgot-password.page.ts`, `reset-password.page.ts`, `select-company.page.ts`, `session-expired`, `denied`, `access-denied`
- `onboarding.page.ts` (559), `payment.page.ts` (375), `card-form.ts`, `package-card.ts`

Shared: `confirm-dialog`, `focus-trap`, `multi-select`, `list-filter-bar`, `list-stats`, `shell-header`, `shell-layout`.

### Weakly covered core

| File | Statements | Why it matters |
| --- | --- | --- |
| `core/auth/session.store.ts` | 2% | Every sign-in, company switch and sign-out state change |
| `core/auth/csrf.service.ts` | 18% | Antiforgery token for every write |
| `core/error/global-error.service.ts` / banner | 16–23% | The only error surface the app has |
| `members.service.ts` | 23% | Invite catalogue, role scope |

### Assertions that encode a defect

`login.page.spec.ts` and `set-password.page.spec.ts` do not test that a submit with empty or invalid input shows a field message — consistent with ACC-001 (#3105) going unnoticed.

## E2E tests (Playwright)

| Spec | What it does | Backend |
| --- | --- | --- |
| `e2e/visual.spec.ts` | Screenshot baselines of 17 pages × light/dark × en/ar + narrow | **Mocked** (`e2e/api-mocks.ts`) |
| `e2e/applications.spec.ts` | Applications launcher | Mocked |
| `e2e/permission-labels.spec.ts` | Permission label text | Mocked |

No E2E test talks to a real backend, signs in, or performs any create/edit/delete. No workflow (register → set password → sign in → onboarding → invite → roles → teams) is tested end to end. The config's comment says so: "API calls are fulfilled in the spec, never sent to staging."

## Tests added by this audit

None yet. Regression tests are written together with each approved fix.
