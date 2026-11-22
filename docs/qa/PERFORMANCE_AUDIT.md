# Performance audit — Brooch Account

| Item | Measurement | Result |
| --- | --- | --- |
| Production bundle | Initial 498 kB raw / 113 kB transfer; largest lazy chunks roles 79 kB, members 75 kB, teams 74 kB | Acceptable |
| Build | `ng build` 9.7 s, no warnings | PASS |
| Page load to network idle (dev server, staging API, 1366) | applications 2.3 s, members 2.5 s, roles 2.7 s, teams 2.4 s, my access 2.7 s, account 2.4 s | Acceptable for a dev build; production build not timed |
| Boot | `/i18n` and `/me` fetched in parallel (code) | PASS |
| Repeated requests | Account page calls `GET /me/companies` twice per visit; each page re-reads `/me` + `/me/companies` on full load | Minor (not filed) |
| Polling | Payment result polling is bounded with back-off (code) | PASS |
| Memory / long sessions | Not measured | NOT TESTED |
| Large datasets | Companies had ≤ 4 members, 15 roles, 8 teams | NOT TESTED at scale |

## Update — 21 Nov 2026 (final audit)

Re-measured on the production build. "Repeated requests" (Account `/me/companies` twice) is now
tracked as **PERF-04**; "Memory / long sessions" was tested (no leak); "Large datasets" was tested
with mocked data (**PERF-06**: 1,000 members → 586 ms long task). Lighthouse on public routes:
desktop 92–98, mobile 64–79 with LCP 4.1–5.2 s (**PERF-01**). Full results:
[FINAL_DEEP_PERFORMANCE_AUDIT.md](FINAL_DEEP_PERFORMANCE_AUDIT.md); tasks:
[PERFORMANCE_OPTIMIZATION_CHECKLIST.md](PERFORMANCE_OPTIMIZATION_CHECKLIST.md).
