# QA master plan — Brooch Account

## Scope

The Account SPA (SSO hub + tenant workspace): sign-in, registration, password flows, company selection, onboarding and paid subscription, applications launcher, members, roles, teams, my access, account (profile, sessions). Out of scope: CRM, Administration, Listing, the backend itself (read for verification only).

## Environment

| Item | Value |
| --- | --- |
| Code | `stg` @ d37131a (working tree clean; audit docs untracked) |
| SPA | `ng serve` at https://dev.account.brooch.sa:4300 (development configuration); production build checked separately |
| API | **Staging** `https://stg.api.brooch.sa` — chosen by the user. Only QA test data written (see PRODUCTION_READINESS_REPORT.md). Production never contacted. |
| Email | Brooch dev mailbox (smtp4dev) at https://devmailbox.brooch.sa, read through its API; test addresses on `example.com` |
| Payments | Moyasar test mode (`pk_test_…`), 3-D Secure emulator |
| Backend source | `../backend/api-v2` (branch `feature/full-cycle-identity`) — read to find root causes; may differ from what staging runs |
| Browser | Playwright Chromium (scripts kept outside the repo) |
| Work items | Azure DevOps `Brooch/Brooch_Platform` — see AZURE_DEVOPS_REPORT.md |

## Rules for this audit

- Every confirmed defect → Azure DevOps Bug assigned to the verified user, after a duplicate search.
- Fixes are proposed, then applied **one at a time after approval**, in a separate local QA branch. Nothing is pushed.
- No bug is closed without a passing retest.

## Live checklist

| Feature | Analysed | Test cases | Unit audit | API | UI | E2E (real) | Calc | Security | Bugs | Fix | Regression |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sign in | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | n/a | ✔ | #3105 #3107 | pending approval | – |
| Register | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | n/a | ✔ | #3105 #3106 | pending | – |
| Forgot / reset / set password | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | n/a | ✔ | #3105 #3109 #3110 | pending | – |
| Select company / switch | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | n/a | ✔ | – | – | – |
| Onboarding | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | #3108 #3113 | pending | – |
| Payment | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ (test mode) | ✔ | ✔ | #3111 #3112 | pending | – |
| Applications | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | n/a | ✔ | – | – | – |
| Members | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | #3115 #3116 #3117 | pending | – |
| Roles | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | #3115 #3117 | pending | – |
| Organization (teams) | ✔ | ✔ | ✔ | ✔ | ✔ | partial (archive) | ✔ | ✔ | #3115 #3118 | pending | – |
| My access | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | – | – | – |
| Account (sessions, sign out) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | #3114 | backend | – |
| Build & release config | ✔ | – | – | – | – | – | – | ✔ | O-7 (not a bug) | – | – |
