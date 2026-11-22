# Azure DevOps report — Brooch Account QA audit

Audit started 20 Nov 2026. Organisation `Brooch`, project `Brooch_Platform`.

## Access verification

| Check | Result | Evidence |
| --- | --- | --- |
| Organisation and project reachable | PASS | `az devops project show` → `Brooch_Platform`, id `0f6786cf-…`, state `wellFormed`, process `Brooch_Agile` |
| Authentication method | Azure CLI 2.89.1 with the `azure-devops` 1.0.7 extension, using the CLI's saved DevOps sign-in. No token in environment variables, none entered in chat. | `az version`; `AZURE_DEVOPS_EXT_PAT` not set |
| Read work items | PASS | WIQL queries return bugs. The CLI caps a result set at 1,000 rows, so duplicate searches use targeted title/tag filters. |
| Authenticated identity | PASS — **Ali Ali** `aliabdelftah104@gmail.com` | Resolved through WIQL `@Me` (756 items assigned to or created by it) |
| Create Bug work items | PASS | Bug #3105 created and read back (below) |
| Assign to the authenticated user | PASS | #3105 `System.AssignedTo` = Ali Ali |
| Attach screenshots and videos | PASS | Uploaded through the Azure DevOps SDK bundled with the az devops extension, using the same saved sign-in (no token handled). Round-trip check: screenshot 270,478 bytes and recording 2,437,656 bytes identical after download. |

## Project configuration (read from the project, not invented)

| Item | Value |
| --- | --- |
| Bug states | New (Proposed), Active, Reopened (In progress), Resolved, Ready for Test (Resolved), Closed (Completed) |
| Text fields used | `Microsoft.VSTS.TCM.ReproSteps` (no separate Description on Bug), `Microsoft.VSTS.TCM.SystemInfo` for environment |
| Severity | `1 - Critical`, `2 - High`, `3 - Medium`, `4 - Low` |
| Priority | 1–4 |
| Area path | `Brooch_Platform` (no child areas) |
| Iteration path | Root `Brooch_Platform` (as the earlier audit bugs use); Sprint 1–23 and others exist |
| Title convention | `FE-<Product>-<Feature>-<defect>` / `BE-…` (earlier Listing and Admin audits). This audit uses `FE-Account-…`. |
| Tags | `FE; Account; QA-Audit; Production-Readiness` plus a feature tag |

The work-item-type fields endpoint could not be called through the CLI, so required fields were taken from a created-and-accepted bug: Title is the only field the server refused to go without.

## Existing Account-app bugs (duplicate baseline)

No bug titled `FE-Account`/`BE-Account` or tagged Account/Identity existed before this audit. Related existing bug to retest:

- #2367 [New] FE/BE-Set Password link redirects to the currently logged-in account instead of the newly activated account

## Bugs created

| # | Azure DevOps | Title | Severity | Priority | Assigned to (verified) |
| --- | --- | --- | --- | --- | --- |
| ACC-001 | [#3105](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3105) | FE-Account-Sign-in forms-No message under the field: submit stays disabled and wrong or missing input is never explained | 3 - Medium | 2 | Ali Ali ✔ |
| ACC-002 | [#3106](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3106) | FE-Account-Register-No length limits: a long company or owner name fails with "CompanyName.TooLong" in a banner instead of a message under the field | 3 - Medium | 3 | Ali Ali ✔ |
| ACC-003 | [#3107](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3107) | FE-Account-Error Handling-Every failed sign-in, register or password request leaves an unhandled error in the browser console | 4 - Low | 3 | Ali Ali ✔ |

| ACC-004 | [#3108](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3108) | FE-Account-Onboarding-Company step shows no message when a required company name is empty | 3 - Medium | 2 | Ali Ali ✔ |
| ACC-005 | [#3109](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3109) | BE-Account-Password policy-Passwords longer than 16 characters are refused ("Password is too long") | 3 - Medium | 2 | Ali Ali ✔ |
| ACC-006 | [#3110](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3110) | FE-Account-Set and reset password-Password rules are not shown and are reported only in a banner after submit | 3 - Medium | 2 | Ali Ali ✔ |
| ACC-007 | [#3111](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3111) | FE-Account-Payment-Card form: expired date and invalid card number get only a generic banner, and the CVC message is hidden while the expiry is wrong | 3 - Medium | 2 | Ali Ali ✔ |
| ACC-008 | [#3112](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3112) | FE-Account-Payment-After a successful card payment the payer is sent to the sign-in page with no confirmation | 2 - High | 1 | Ali Ali ✔ |
| ACC-009 | [#3113](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3113) | FE-Account-Onboarding-Activating a free trial shows "Payment successful" | 4 - Low | 3 | Ali Ali ✔ |
| ACC-010 | [#3114](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3114) | BE-Account-Sessions-Sessions ended at onboarding are still listed as Active in "My sessions" | 3 - Medium | 3 | Ali Ali ✔ |
| ACC-011 | [#3115](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3115) | FE-Account-Roles and Organization-Page stays on the loading skeleton forever when its data fails to load | 2 - High | 2 | Ali Ali ✔ |
| ACC-012 | [#3116](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3116) | FE-Account-Members-Stat cards count only the filtered list | 3 - Medium | 3 | Ali Ali ✔ |
| ACC-013 | [#3117](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3117) | FE-Account-Members-Inviting someone who is already a member shows the error in the page banner, over the dialog | 4 - Low | 3 | Ali Ali ✔ |
| ACC-015 | [#3119](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3119) | FE-Account-Members-A removed member still shows "Resend invitation" and "Remove", and both fail with an error | 3 - Medium | 3 | Ali Ali ✔ |
| ACC-014 | [#3118](https://dev.azure.com/Brooch/Brooch_Platform/_workitems/edit/3118) | FE/BE-Account-Organization-Making yourself a team manager (or replacing yourself) signs you out immediately | 3 - Medium | 2 | Ali Ali ✔ |

Each bug was read back after creation: type Bug, state New, assigned to Ali Ali, severity, priority and full repro text present. 15 bugs created (#3105–#3119), 0 duplicates filed. All 15 rewritten in QA language with inline screenshots and screen recordings attached; read back: every item has ≥1 image and ≥1 video, no code references.

### Updates to work items

| ADO | Change | Verified |
| --- | --- | --- |
| #3117 | Discussion comment: the same duplicate-error pattern on Create role (409 `Role.CodeAlreadyExists`) | rev 2 read back |

### Existing bugs found in duplicate searches (not re-filed)

| ADO | State | Title | Relation |
| --- | --- | --- | --- |
| #2361 | New | FE/BE-Company registration form accepts Arabic characters in English company name value | Account Register; retest when signed-out checks are extended |
| #2364 | New | FE/BE-Arabic company name field accepts English characters | Account Register |
| #2365 | New | FE/BE-User can register without providing first name and last name | Account Register — contradicts current design ("names are optional"); needs a product decision |
| #2366 | New | FE/BE-User can register without providing Arabic and English company names | Same as #2365 |
| #2367 | New | FE/BE-Set Password link redirects to the currently logged-in account instead of the newly activated account | Account Set password; not retested yet (needs a signed-in browser opening another account's link) |
| #2363 | New | FE/BE-Password reset link is always expired when attempting to set a new password | **Did not reproduce** on this build: real forgot → reset → sign-in passed. Left for the owner to retest/close. |
| #3020 | Ready for Test | FE-Error Handling-… unhandled HttpErrorResponse in the console | Same pattern as #3107 but other apps' pages — not a duplicate |

## Creation failures

| When | What | Outcome |
| --- | --- | --- |
| 20 Nov | First create call used route `type=$Bug`; the CLI adds `$` itself → 404 | Nothing created; retried with `type=Bug` → #3105 |
| 20 Nov | Screenshot upload | Not possible with the CLI (see Attach screenshots) |

## Bugs updated after fixes

None yet. Fixes wait for per-change approval.
