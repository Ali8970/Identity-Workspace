# Provider Edit Form performance investigation — Brooch Account

**Date:** 21 Nov 2026 · **Task ID:** PEF-01 · **Status:** NOT_APPLICABLE to this repository.

## Finding

The Account SPA (`Brooch-Identity`) has **no provider edit form**, and no earlier Account audit
mentions one.

How this was checked:

- Every route in `src/app/app.routes.ts`: sign-in pages, onboarding (company, package, payment,
  payment results), applications, members, roles, teams, my access, account. No provider page.
- Every case-insensitive "provider" match in `src/` (32 files) is the **Moyasar payment provider**:
  `core/payments/provider-url.ts`, `moyasar-tokenization.service.ts`, `payment-redirect.ts`,
  `features/onboarding/...` and `subscription.model.ts`. None is an edit form.
- `public/i18n/en.json`: "provider" appears only in payment copy ("Your card is sent straight to our
  payment provider…").
- The 20 Nov Account reports (`docs/qa/*.md`) do not mention a provider form or a slow form.

## Where the form is

A search across `D:\Project\Brooch` found it in the **Administration** application:

- `D:\Project\Brooch\Adminstration-qa\src\app\features\service-providers\` — for example
  `pages/service-provider-form-page/service-provider-form-page.ts`,
  `components/provider-form/provider-form.ts`, `components/provider-services-section/`,
  `components/provider-media-section/`, `components/provider-coverage-section/`.
- That repository (branch `qa/production-readiness-audit`) already contains
  `.claude/reports/PROVIDER_EDIT_FORM_PERFORMANCE_INVESTIGATION.md`, together with
  `IMPROVEMENT_MASTER_CHECKLIST.md`, `IMPROVEMENT_ROADMAP.md`, `IMPLEMENTATION_PROGRESS.md`,
  `PERFORMANCE_OPTIMIZATION_CHECKLIST.md` and `SECURITY_IMPROVEMENT_PLAN.md` — the documents the
  audit request refers to as "existing".

## What was not done

The Administration repository was **not** audited, measured or modified here. It is a separate
application with its own branch, plan and history, and the request did not name it. The form's
loading sequence, API calls, dependency map and the cause of its slowness are therefore not
covered by this document.

## What is needed to complete PEF-01

1. Your confirmation that the final audit should (also) run on the Administration app.
2. Run there, in that repository, against its existing plan: read its earlier investigation, then
   measure the form in a browser (cold and warm load, request waterfall, long tasks while typing
   and on step changes, save round trip), separating network time, JS time, rendering and
   validation, as the audit request describes.
3. Access to a signed-in Administration session on staging with a test provider record that can be
   edited.

## Effect on the Account plan

PEF-01 is listed in the Account master checklist and roadmap as NOT_APPLICABLE with a pointer to
the Administration repository, so it is not lost. It has no priority, dependency or production
impact for Account.
