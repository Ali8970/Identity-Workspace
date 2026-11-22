# UI / UX audit — Brooch Account

## Validation UX (your rule: message under the field)

| Form | Under-field messages | Result |
| --- | --- | --- |
| Sign in, Register, Forgot, Reset, Set password | Never shown (button disabled) | FAIL #3105 |
| Register — long names | Raw key in banner | FAIL #3106 |
| Set / reset — password rules | Banner only | FAIL #3110 |
| Set / reset — mismatch | Under Confirm | PASS |
| Onboarding company | None at all | FAIL #3108 |
| Card form | 3 of 4 on empty; provider errors in banner | FAIL #3111 |
| Invite member (3 steps) | Under each field, focus first invalid | PASS (duplicate → #3117) |
| Edit member roles | Save disabled, header explains | PASS |
| Create role (3 steps) | Under each field, focus first invalid | PASS (duplicate → #3117) |
| Create team | Under name, focus | PASS |

## Responsive

- Auth pages (login, register, forgot, set password) × 1920, 1440, 1366, 1024, 768, 390, 360: no horizontal scroll (28/28).
- Workspace pages (applications, members, roles, teams, my access, account) at 1366 and 390: no horizontal scroll. Other widths not checked.

## Language / RTL

Arabic switch sets `dir=rtl`, `lang=ar`; login and register fully translated, no raw keys, no overflow at 360. Workspace pages in Arabic not checked. Raw server keys can appear in either language (#3106).

## States and feedback

- Loading: skeletons everywhere; **stuck forever on failure** for Roles / Organization (#3115).
- Success: clear inline confirmations for invite, resend, remove; toast after onboarding wording wrong for free plans (#3113); no confirmation after payment (#3112).
- Dialogs: focus trap, Escape closes, confirmation dialogs for remove member and role deactivation with clear consequences.
- Sign-out without explanation after self-manager change (#3118).

## Accessibility (manual)

Labels on inputs, `role=alert` on error text, `aria-invalid` / `aria-describedby` in workspace dialogs, step indicators with `aria-current`. Gaps: auth form errors not linked by `aria-describedby` on every field (part of #3105 fix); CVC error has no id. No automated axe scan was run.
