# Data and calculation audit — Brooch Account

Method: sign in as the QA owner, fetch the raw API data in the same browser session, recompute every card independently, compare with what the page shows (`flowC`). Then change data (invite, remove, create role, deactivate, create team) and re-check.

| Card | Formula in code | Independent value | UI | Result |
| --- | --- | --- | --- | --- |
| Members — Members | `members().length` (status-filtered list) | 1 → 2 → 3 → 4 → 3 after each change | same | PASS unfiltered; **FAIL with a status filter** (#3116) |
| Members — Active | rows with `tenantMembershipStatus === 'Active'` | 1 / 2 / 3 | same | PASS (pending invitees count as Active — O-1) |
| Members — Suspended | status Suspended | 0 | 0 | PASS |
| Members — Pending activation | `isPending(row)` | 0 → 1 → 2 → 1 | same | PASS unfiltered; counts a Removed invitee under the Removed filter (#3116) |
| Roles — Roles / Active / Inactive | length / isActive / !isActive | 13 → 14 → 15; deactivate → 14/1 → 15/0 | same | PASS |
| Roles — Applications | distinct `applicationKey` of roles | 4 | 4 | PASS |
| Organization — Teams | all nodes of the tree | 6 → 7 | same | PASS |
| Organization — Applications | nodes with `kind === 'Application'` | 3 | 3 | PASS |
| Organization — Missing managers | nodes with `isMissingManager` | 2 → 3 (new team) → 2 (manager set); `/teams/missing-manager` also 2 | same | PASS |
| My access — Roles | `summary.rolesCount` | 4 roles in `/me/access` | 4 | PASS |
| My access — Permissions | `summary.permissionsCount` | 34 + 88 + 60 + 35 = 217 grants, **185 unique** = catalogue size | 185 | PASS |
| Account — Companies | `/me/companies` length | 1 (owner), 2 (owner 2) | same | PASS |
| Account — Sessions | `/me/sessions` length | 3 listed, only 2 authenticate | 3 | **FAIL (data)** — #3114 |
| Any card when its load fails | – | unknown | 0 / 0 / 0 / 0 shown as facts | **FAIL** — #3115 |

## Subscription dates and amounts

| Item | Expected | Server | UI | Result |
| --- | --- | --- | --- | --- |
| Free trial (Listing & CRM & Landlord) | 3 months from activation, price 0 | 2026-11-20T13:30:59Z → 2027-02-20T13:30:59Z, 0 SAR, installment 1 × 0 Paid | "Free · 3-month trial" | PASS |
| Growth annual | 12 months, SAR 1,200 | 2026-11-20T13:38:51Z → 2027-11-20T13:38:51Z, installment 1 × 1,200 Paid | "SAR 1,200.00 / year", "Pay SAR 1,200.00" | PASS |
| Limits on trial vs Growth | from package features | trial: seats 10, teams 10, roles 20; Growth: 25 / 25 / 50 | not displayed | n/a |
| Payment window | 24 h | expiresAt = createdAt + 24 h | "About 1d 0h left" | PASS |

Amounts are rendered with `formatMoney` from the server values; the client never sends an amount (checked: `POST /subscriptions` carries only `packageId`; `/pay` only the token).

Not verified: proration / upgrades, multi-installment plans, time-zone edges of the payment window, VAT (none shown).
