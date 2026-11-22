# Feature test cases — Brooch Account

Environment: `stg` @ d37131a at https://dev.account.brooch.sa:4300 → staging API. Chromium (Playwright). Run 20 Nov 2026.
Evidence files are in `evidence/`. Statuses: PASS, FAIL, BLOCKED, NOT TESTED, NOT APPLICABLE.

## Signed out (executed)

| ID | Feature | Scenario | Test data | Expected | Actual | Status | Bug |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AUTH-01 | Sign in | Empty form, Enter / click | — | Message under Email and Password | Button disabled, no message | FAIL | #3105 |
| AUTH-02 | Sign in | Invalid email + blur | `not-an-email` | Message under Email | No message, button disabled | FAIL | #3105 |
| AUTH-03 | Sign in | Wrong credentials | `acc-qa-nouser@example.com` | Stay on /login, one clear message | 401 `Identity.InvalidCredentials`; one banner "Invalid email or password"; stays on /login | PASS | — |
| AUTH-04 | Sign in | Console after failed sign-in | as AUTH-03 | No uncaught error | `ERROR {status: 401 …}` logged | FAIL | #3107 |
| REG-01 | Register | Empty / invalid email | — | Message under Email | Button disabled, no message | FAIL | #3105 |
| REG-02 | Register | 201-char company name | 201 × A, example.com email | Message under the field / input limited | 400; banner "CompanyName.TooLong"; nothing under field | FAIL | #3106 |
| FPW-01 | Forgot password | Empty / invalid email | — | Message under Email | Button disabled, no message | FAIL | #3105 |
| FPW-02 | Forgot password | Unknown email (anti-enumeration) | `acc-qa-nouser@example.com` | Same success message as a known email | 200; "If an account exists…" success screen | PASS | — |
| RPW-01 | Reset password | Empty form | — | Messages under fields | Button disabled, no message | FAIL | #3105 |
| RPW-02 | Reset password | Bad link | random userId, bogus token | Clear "link invalid/expired" | 400 `FORGOT_PASSWORD_LINK_EXPIRED`, banner "This password recovery link has expired…" | PASS | — |
| SPW-01 | Set password | Empty form | — | Messages under fields | Button disabled, no message | FAIL | #3105 |
| SPW-02 | Set password | Bad link | random userId, bogus code | Clear "link invalid" | 400 `Identity.Activation.LinkInvalid`, banner "This activation link is invalid…" | PASS | — |
| NAV-01 | Guards | 11 protected URLs signed out (`/`, `/applications`, `/members`, `/roles`, `/teams`, `/my-access`, `/account`, `/onboarding/company`, `/onboarding/payment`, `/onboarding/payment-done`) | — | → `/login?returnUrl=<path>` | All redirected with the correct returnUrl | PASS | — |
| NAV-02 | Guards | `/select-company` signed out | — | → /login with restart notice | `/login?selectionRestartRequired=1` | PASS | — |
| NAV-03 | Router | Unknown URL | `/does-not-exist` | Home → login | `/login?returnUrl=%2F` | PASS | — |
| UI-01 | Responsive | 4 auth pages × 7 viewports (1920×1080 … 360×800) | — | No horizontal scroll, nothing clipped | 28/28 no overflow | PASS | — |
| I18N-01 | Arabic | Switch language on /login | — | `dir=rtl`, `lang=ar`, Arabic text | rtl/ar, title "تسجيل الدخول" | PASS | — |
| I18N-02 | Arabic | /register in Arabic at 1366 and 360 | — | No raw keys, no overflow | No raw keys, no overflow | PASS | — |

## Signed in (executed on staging with QA test data)

Test data created for this audit (all on staging, emails on the reserved `example.com` domain, mail read from the Brooch dev mailbox): owner `acc-qa-owner-11201327@example.com` (company "ACC QA Owner Co 11201327", TNT-000099, free trial), owner 2 `acc-qa-owner2-11201334@example.com` (company "ACC QA Paid Co 11201334", TNT-000100, Growth paid in Moyasar test mode, also a member of TNT-000099), limited member `acc-qa-member-11201343@example.com` (CRM Credit Manager only), roles `QA_ROLE_201359` and `QA_DUPQA_ROLE_201359`, teams "QA Team 201403", "QA Team C 1418", removed member `acc-qa-remove-11201344@example.com`.

| ID | Feature | Scenario | Expected | Actual | Status | Bug |
| --- | --- | --- | --- | --- | --- | --- |
| REG-03 | Register | New company, valid data | 201, "check your email" | 201 `Tenant.Registered`; set-password email in ~2 s | PASS | — |
| SPW-03 | Set password | Weak password `abc` | Rules under the field | 400; rules only in banner | FAIL | #3110 |
| SPW-04 | Set password | Mismatch | Message under Confirm | "Passwords do not match." under field | PASS | — |
| SPW-05 | Set password | 17-char strong password | Accepted | 400 "Password is too long" | FAIL | #3109 |
| SPW-06 | Set password | 13-char strong password | Accepted → login?activated=1 | 200, "Your password is set" banner | PASS | — |
| SPW-07 | Set password | Reuse a used link | Refused | "This activation link is invalid" | PASS | — |
| AUTH-05 | Sign in | First sign-in, company Onboarding | → /onboarding/company | → /onboarding/company | PASS | — |
| ONB-01 | Onboarding | Clear both names → Continue | Messages under fields, focus | Nothing shown, focus on button, 0 requests | FAIL | #3108 |
| ONB-02 | Onboarding | Save company → package list | 6 packages, prices from server | 4 free trials + Growth SAR 1,200/yr + Professional SAR 2,000/yr | PASS | — |
| ONB-03 | Onboarding | Free trial (Listing & CRM & Landlord) | Activated, sign in again | 200; /login?onboarded=1; toast "Payment successful" | FAIL (copy) | #3113 |
| ONB-04 | Onboarding | Re-enter wizard after completion | → /applications | All 3 wizard URLs → /applications | PASS | — |
| PAY-01 | Payment | Paid package → card step | Amount from server, test key | SAR 1,200.00, Moyasar `pk_test_…`, 24 h window | PASS | — |
| PAY-02 | Payment | Empty card form → Pay | Messages under all 4 fields | Name, number, expiry only — CVC hidden | FAIL | #3111 |
| PAY-03 | Payment | Card failing checksum | Message under number, nothing sent | Moyasar 400; generic banner | FAIL | #3111 |
| PAY-04 | Payment | Expired card 01/20 | Message under expiry, nothing sent | Tokenized; `/pay` 422; generic banner | FAIL | #3111 |
| PAY-05 | Payment | Reopen pending purchase | "Enter card details" resumes | `retry-payment` 200, card form returns | PASS | — |
| PAY-06 | Payment | Test card + 3DS approve | Done screen / success | Paid, subscription Active — but bare /login, no message | FAIL | #3112 |
| SUB-01 | Subscription | Trial and paid periods | Trial 3 months, annual 12 months | 2026-11-20→2027-02-20; 2026-11-20→2027-11-20; installment 1 × SAR 1,200 Paid | PASS | — |
| APP-01 | Applications | Launcher after onboarding | Included apps available | Listing, Management, Sales available; 3 unavailable | PASS | — |
| AUTH-06 | Sign in | Single-app member | Redirect to that app | → CRM `/commissions/admin` | PASS | — |
| AUTH-07 | Sign in | User with 2 companies | /select-company | Picker with both; pick → CRM (only app there) | PASS | — |
| SES-01 | Company switch | Header switcher | Switch + data rescoped | `select-membership` 200; members list = new company | PASS | — |
| SES-02 | Sign out this device | Two sessions | Only this one ends | This 401, other 200 | PASS | — |
| SES-03 | Sign out all devices | Two sessions | Both end | `logout-all` 200; both 401; Back → login | PASS | — |
| SES-04 | Sessions list | After onboarding | Only live sessions | Dead onboarding session listed Active | FAIL | #3114 |
| FPW-03 | Forgot/reset | Real link, new password | Changed; sign in works | 200; signed in with new password | PASS | (#2363 not reproduced) |
| MEM-01 | Members | Invite — empty / bad email | Field messages, focus | Messages under email + name; focus email | PASS | — |
| MEM-02 | Members | Invite — no app / no role | Field messages | "Choose at least one application." / "Select at least one role." | PASS | — |
| MEM-03 | Members | Invite new user | 201, pending, stats update | 201; Members 2 / Active 2 / Pending 1 | PASS | (O-1) |
| MEM-04 | Members | Invite existing Brooch user | Added, welcome-back | 201 `userAlreadyExisted: true`, correct message | PASS | — |
| MEM-05 | Members | Duplicate invite | Message under email | 409 in banner over dialog | FAIL | #3117 |
| MEM-06 | Members | Remove member (confirm dialog) | Gone, stats −1, persists | DELETE 200; 4→3; same after refresh | PASS | — |
| MEM-07 | Members | Status filter = Removed | Cards unchanged | Cards 1/0/0/1 | FAIL | #3116 |
| MEM-08 | Members | Edit roles (add / restore) | Saved, row updates | PUT roles 200 ×2 | PASS | — |
| MEM-09 | Members | Edit roles — none selected | Can't save, reason shown | Save disabled; header says "At least one role is required" | PASS | — |
| MEM-10 | Members | Resend activation | Sent | 200, "same link they already had" | PASS | — |
| ROL-01 | Roles | Create — empty step | 4 field messages, focus | 4 messages; focus first field | PASS | — |
| ROL-02 | Roles | Bad code `bad code!` | Field message | "Use only letters, numbers, hyphens and underscores" | PASS | — |
| ROL-03 | Roles | Create CRM role | 201, stats +1 | 201; Roles 13→14 | PASS | — |
| ROL-04 | Roles | Duplicate code | Message under code | 409 in banner | FAIL | #3117 (comment) |
| ROL-05 | Roles | Deactivate / activate | Confirm, stats move | Clear confirm; Active 14/Inactive 1 → back | PASS | — |
| TEAM-01 | Teams | Create — empty name | Field message, focus | "A team name is required."; focus name | PASS | — |
| TEAM-02 | Teams | Create under CRM | 201, stats update | 201; Teams 6→7; Missing managers 2→3 | PASS | — |
| TEAM-03 | Teams | Self as manager / replace self | Stay signed in | Signed out to bare login | FAIL | #3118 |
| TEAM-04 | Teams | Other member as manager; add member | Saved, owner stays | Owner stayed signed in | PASS | — |
| TEAM-05 | Teams | Archive | Archived, stats −1 | Archive disabled on a team with members and manager; archive itself not executed | NOT TESTED | — |
| PERM-01 | Limited member | Account navigation | Admin pages hidden | Only Applications, My access, Account | PASS | — |
| PERM-02 | Limited member | Direct /roles, /teams | Access message | API 403 correctly; page frozen on skeleton | FAIL | #3115 |
| PERM-03 | Limited member | Direct /members | Access message, no fake numbers | 403; "could not be loaded / Try again"; cards 0/0/0/0 | FAIL | #3115 |
| ERR-01 | Roles/Teams/Members | Simulated 500 and offline | Error panel + retry | Frozen skeleton | FAIL | #3115 |
| STAT-01 | All stat cards | Independent recount from raw API | Equal | Members, Roles, Teams, Missing managers, My access (185 unique of 217), Companies all equal | PASS | — |

## Not tested (and why)

| Area | Reason |
| --- | --- |
| Team archive | Disabled for a team with members; emptying the team was not done in this run |
| Declined card / payment failure screen | Moyasar test decline card not run |
| Subscription limits (max roles 20 / teams 10 / users 10 on trial) | Would create many records; not run |
| Session-expired page with a real expired session | Needs a 12 h session or server-side expiry |
| Login intent from CRM (`/login?intentId=…`) | Needs CRM to start an intent |
| #2367 set-password link while signed in as another user | Not run |
| Workspace pages in Arabic and at all 7 viewports | Only 1366 and 390 checked (no overflow) |
| Automated accessibility scan (axe) | Not installed; not run |
