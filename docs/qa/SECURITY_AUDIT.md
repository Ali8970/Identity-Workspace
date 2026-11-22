# Security audit — Brooch Account

| Area | Check | Result |
| --- | --- | --- |
| Token storage | Session is an HttpOnly cookie `brooch_sid` on `.brooch.sa`; nothing in localStorage except theme/language preferences | PASS |
| CSRF | Writes carry `X-XSRF-TOKEN` from `GET /auth/csrf`; public auth routes exempt; one retry on `Auth.AntiforgeryFailed` | PASS (code + traffic) |
| Authorization | Limited member: admin nav hidden; `/memberships`, `/roles`, `/teams/tree` refused with 403 by the API | PASS (server enforces); UI handling FAIL #3115 |
| Cross-tenant | After company switch, members list shows only the new company's members | PASS |
| Sign out | This device / all devices end sessions server-side; Back does not reveal the app | PASS |
| Session listing | Ended sessions listed as Active | FAIL #3114 |
| Password policy | 8–16 chars, upper, lower, digit, symbol; max 16 contradicts NIST 800-63B / ASVS 2.1.2 | FAIL #3109 |
| Account enumeration | Forgot password returns the same message for unknown emails | PASS |
| Link reuse | Used set-password link refused | PASS |
| Open redirect | `returnUrl` accepted only if it starts with `/` and not `//`; used through the router (in-app). `/\host` passes the check but is only ever handed to the router (all `leaveAuthenticatedGuestRoute` callers pass the router) | PASS (keep it that way) |
| Server redirects | `redirectUrl` / `completionUrl` from the API followed with full navigation if http(s) — trusted server input | Accepted risk |
| Card data | Card goes straight to Moyasar with a publishable key; Brooch receives only the token; no amount sent by the client | PASS |
| Production bundle | No source maps, no secret-looking strings; only `stg.api.brooch.sa` | PASS; **prod build targets staging (O-7)** |
| XSS | No `innerHTML` / `bypassSecurityTrust*` in app code (searched); names with Arabic and long text rendered as text | PASS (static) |
| Dev header | `X-Brooch-Dev-Client` only sent from dev hosts and compiled off in production | PASS |

Not done: automated DAST, CSP / security headers of the deployed host (dev server only), dependency CVE scan.

## Update — 21 Nov 2026 (final audit)

Every PASS above was re-checked in code and still holds. The "Not done" items were partly done:
staging security headers checked (CSP too permissive → **SEC-01**; Referrer-Policy → **SEC-02**;
antiforgery cookie without `Secure` → **SEC-03**) and a fresh dependency scan (0 vulnerabilities).
DAST is still not done. Server redirects ("Accepted risk") are now tracked as **SEC-05** for a
decision. Full results: [FINAL_DEEP_SECURITY_AUDIT.md](FINAL_DEEP_SECURITY_AUDIT.md); plan:
[SECURITY_IMPROVEMENT_PLAN.md](SECURITY_IMPROVEMENT_PLAN.md).
