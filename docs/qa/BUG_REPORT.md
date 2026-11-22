# Bug report — Brooch Account QA audit

Environment: branch `stg` @ d37131a (Angular 22.3.0), `ng serve` at https://dev.account.brooch.sa:4300 → staging API https://stg.api.brooch.sa. Chromium via Playwright, Windows 11. Moyasar in test mode. Run 20 Nov 2026. Every bug is assigned to Ali Ali and was read back after creation. Evidence files are in `evidence/`.

| ID | ADO | Feature | Severity | Pri | Status | Fix |
| --- | --- | --- | --- | --- | --- | --- |
| ACC-008 | [#3112](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3112) | Payment — payer lands on bare sign-in after a successful payment | **2 - High** | 1 | New | Waiting for approval |
| ACC-011 | [#3115](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3115) | Roles / Organization frozen on skeleton when load fails (403, 500, offline); Members shows 0s | **2 - High** | 2 | Ready for Test (22 Nov) | Fixed on qa/fixes-2026-11 (0f9589a), verified on staging |
| ACC-001 | [#3105](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3105) | Sign-in forms: submit disabled, no field messages | 3 - Medium | 2 | New | Waiting for approval |
| ACC-004 | [#3108](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3108) | Onboarding company step: no field messages | 3 - Medium | 2 | New | Waiting for approval |
| ACC-005 | [#3109](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3109) | **BE** password policy caps at 16 characters | 3 - Medium | 2 | New | Backend team |
| ACC-006 | [#3110](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3110) | Set/reset password: rules not shown, errors only in banner | 3 - Medium | 2 | New | Waiting for approval |
| ACC-007 | [#3111](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3111) | Card form: expired / invalid card only in banner; CVC message hidden | 3 - Medium | 2 | New | Waiting for approval |
| ACC-014 | [#3118](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3118) | **FE/BE** making yourself team manager signs you out | 3 - Medium | 2 | New | Needs backend + FE |
| ACC-002 | [#3106](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3106) | Register: no length limits, raw "CompanyName.TooLong" | 3 - Medium | 3 | New | Waiting for approval |
| ACC-010 | [#3114](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3114) | **BE** ended sessions still listed as Active | 3 - Medium | 3 | New | Backend team |
| ACC-012 | [#3116](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3116) | Members stat cards recount the filtered list | 3 - Medium | 3 | New | Waiting for approval |
| ACC-015 | [#3119](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3119) | Members — removed member still shows Resend invitation / Remove, both fail | 3 - Medium | 3 | New | Waiting for approval |
| ACC-003 | [#3107](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3107) | Unhandled errors in console after failed form requests | 4 - Low | 3 | New | Waiting for approval |
| ACC-009 | [#3113](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3113) | Free trial says "Payment successful" | 4 - Low | 3 | New | Waiting for approval |
| ACC-013 | [#3117](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3117) | Duplicate invite / duplicate role code only in banner over the dialog | 4 - Low | 3 | New (comment added for roles) | Waiting for approval |

Totals: 15 bugs — Critical 0, High 2, Medium 10, Low 3. Front end 12, backend 2, front end + backend 1.

All 15 work items were rewritten on 20 Nov 2026 in QA language (summary, where, test data, steps, expected, actual, impact — no code references) and each carries inline screenshots plus a screen recording with on-screen captions (Attachments tab). Local copies: evidence/bugs/<id>/.

Each Azure DevOps item holds the full steps, expected and actual result, root cause with file and line, API details, proposed fix and planned regression test. The summaries below are for quick reading.

## High

**#3112 — after paying, no confirmation.** Growth (SAR 1,200) paid with the Moyasar test card and 3-D Secure: `/payments/verify` → `paymentState: Paid`, `status: PendingPayment`; the follow-up `GET /subscription-operations/{id}` → 401 (the server ended the onboarding session on activation); `ApiErrorHandler` sends the user to `/login` with nothing. The success notice is only remembered on status `Completed` (`payment-result.page.ts` `markCompleteIfDone`). Subscription confirmed Active and installment Paid afterwards. Evidence `E-pay-test-card.png`.

**#3115 — admin pages freeze on failure.** Reading `.value()` of a resource in error state throws `ResourceValueError` during render (`roles.page.ts:402-403`, teams `tree.value`, `members.page.ts:684-686`). The component state is correct (`loadFailed()` true) but the view never re-renders. Reproduced with 403 (limited member), simulated 500 and offline. Evidence `J-member-roles.png`, `J-member-teams.png`, `K-*.png`.

## Medium

- **#3105** — 5 sign-in forms: `[disabled]="…form().invalid()"` + errors gated on `submitted()`.
- **#3108** — `/onboarding/company`: names required but the template has no error elements.
- **#3109** — `PasswordRules.cs` `.MaximumLength(16)`; a 17-character strong password is refused.
- **#3110** — client checks `required` only; the server's rule list lands in the banner.
- **#3111** — no Luhn and no past-date check; one shared slot hides the CVC message; Moyasar `errors.number` not mapped.
- **#3118** — `PUT /teams/{id}/manager` 200 → next call 401 when the caller is the incoming or outgoing manager; no warning, bare sign-in.
- **#3106** — no `maxLength` on names; server `fieldErrors` not mapped; raw key shown.
- **#3114** — onboarding session cookie gets 401 on `/me` but `/me/sessions` lists it Active (owner 1: 3 listed; owner 2: listed while dead).
- **#3116** — `memberStats` counts the status-filtered `directory`; "Removed" filter gives Members 1 / Active 0 / Pending 1 for a company of 3.

## Low

- **#3107** — `try { await firstValueFrom(...) } finally {}` without `catch` in every submit action.
- **#3113** — `onboarded-notice.ts` always uses `onboarding.successToast.title` = "Payment successful".
- **#3117** — 409 duplicates (invite, role code) shown in the global banner drawn over the dialog's header and close button.

## Observations not filed as bugs (need a product decision or are out of scope)

| # | Observation | Why not filed |
| --- | --- | --- |
| O-1 | A pending invitee is counted under both **Active** and **Pending activation** (backend membership status is `Active` before the person sets a password). | Matches backend semantics; needs a product decision on what "Active" means on the card. |
| O-2 | The login response marks a company still in **Onboarding** with `hasActiveSubscription: true` while `/subscriptions/current` says false. The company picker shows an "Active subscription" badge from this flag. | Seen in the raw responses twice; not yet observed in the picker (needs a user with an onboarding company and a second company). |
| O-3 | Staging package catalogue: "Listing & CRM & **Landloard** Free Trial"; its Arabic name is the English text and its Arabic description is null. | Catalogue data, managed in Administration, not Account code. |
| O-4 | #2365 / #2366 (existing) say names must be required on Register; the current form says they are optional. | Conflicting requirement — product decision. |
| O-5 | #2363 (existing, "reset link always expired") **did not reproduce**: real forgot → reset → sign-in worked end to end on this build. | Existing bug; left unchanged for the owner to retest and close. |
| O-6 | A limited member who opens `/members` sees "This list could not be loaded — Try again"; retrying a 403 never helps. | Folded into #3115's proposed fix (show an access message for 403). |
| O-7 | `environment.prod.ts` points the production build at the **staging** API; no production configuration exists. | Matches the current documented "staging only" intent; a release blocker, not a code defect. |
