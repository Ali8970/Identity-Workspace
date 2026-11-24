You are an expert in TypeScript, Angular, and scalable web application development. You write functional, maintainable, performant, and accessible code following Angular and TypeScript best practices.

## TypeScript Best Practices

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid the `any` type; use `unknown` when type is uncertain

## Angular Best Practices

- Always use standalone components over NgModules
- Must NOT set `standalone: true` inside Angular decorators. It's the default in Angular v20+.
- Do NOT set `changeDetection: ChangeDetectionStrategy.OnPush` explicitly. `OnPush` is the default in Angular v22+.
- Use signals for state management
- Implement lazy loading for feature routes
- Do NOT use the `@HostBinding` and `@HostListener` decorators. Put host bindings inside the `host` object of the `@Component` or `@Directive` decorator instead
- Use `NgOptimizedImage` for all static images.
  - `NgOptimizedImage` does not work for inline base64 images.

## Accessibility Requirements

- It MUST pass all AXE checks.
- It MUST follow all WCAG AA minimums, including focus management, color contrast, and ARIA attributes.

### Components

- Keep components small and focused on a single responsibility
- Use `input()` and `output()` functions instead of decorators
- Use `computed()` for derived state
- Prefer inline templates for small components
- Prefer Signal Forms (`@angular/forms/signals`) for new forms. They are stable in Angular v22+ and provide signal-based state, type-safe field access, and schema-based validation
- When not using Signal Forms, prefer Reactive forms instead of Template-driven ones
- Do NOT use `ngClass`, use `class` bindings instead
- Do NOT use `ngStyle`, use `style` bindings instead
- When using external templates/styles, use paths relative to the component TS file.

## State Management

- Use signals for local component state
- Use `computed()` for derived state
- Keep state transformations pure and predictable
- Do NOT use `mutate` on signals, use `update` or `set` instead

## Templates

- Keep templates simple and avoid complex logic
- Use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Use the async pipe to handle observables
- Do not assume globals like (`new Date()`) are available.

## Services

- Design services around a single responsibility
- Use the `providedIn: 'root'` option for singleton services
- Prefer the `@Service` decorator over `@Injectable({providedIn: 'root'})` for new singleton services (Angular v22+)
- Use the `inject()` function instead of constructor injection

## Brooch Account project

- SPA only (no SSR), zoneless, Signal Forms, Tailwind CSS v4, ngx-translate AR/EN
- Real API via `https://stg.api.brooch.sa` from `https://dev.account.brooch.sa:4300` (ssl) — see `.cursor/rules/identity-domain.mdc`.
  `npm run start:local` serves the same origin against the local API (`127.0.0.1:5050`) through `proxy.local.json`
- Also read `CLAUDE.md` and `.cursor/rules/*`

### Loading states

Three layers, do not invent a fourth:

1. **Global bar** — `loadingInterceptor` counts every `/api/` call into `HttpActivityService` (navigations count too, `core/loading/navigation-progress.ts`); `<app-loading-bar>` in `App` renders it. A write (any non-GET) also raises the transparent click guard in `App` (`data-ui="block-ui"`) until it settles, so a save is never sent twice; `SKIP_BLOCKING` keeps a write non-blocking. Opt a request out entirely with the `SKIP_LOADING` HttpContext token. Never add a page-level "is anything loading" flag. The bar and the shimmer always animate, also under reduced motion (the same in CRM and Administration).
2. **Skeletons** — first paint of page data. One `<page>.skeleton.ts` per page, colocated, extending `SkeletonHost` and built from `<app-skeleton>` + the blocks in `shared/ui/skeleton/`. Reuse the page's real layout utilities so the placeholder matches the design; only the content becomes bars. The shimmer is shared — never restyle a skeleton locally. Time it with `skeletonState()` (`shared/ui/skeleton/skeleton-state.ts`): at once on a first load, after 150 ms (then at least 300 ms) on a reload. Stat cards load as whole-card skeletons (`app-list-stats [loading]`), never as bare boxes or number-only placeholders.
3. **Blocking overlay** — `<app-busy-overlay messageKey="…">` for actions that invalidate the page (logout, company switch, SSO hand-off). When the action ends in a full-page navigation, leave the overlay up rather than clearing it in a `finally`.

Inline `aria-busy` + `.ui-spinner` still belongs on individual busy controls.

### Onboarding purchase & payment

Subscription owns every tenant-facing payment route; this SPA never calls `/payments/*`.
Full contract: `ONBOARDING_FRONTEND_GUIDE.md`. Non-negotiables:

- **Never send an amount, currency, price or status.** `POST /subscriptions` takes `{ packageId }`,
  `…/pay` takes `{ token }`, `…/payments/verify` takes `{ providerPaymentId }`. Prices come from the
  server's snapshot; on screen they are display only.
- **`POST /subscriptions` decides free vs paid**, via `requiresPayment` on the *response*. The
  catalogue's own `requiresPayment` only picks button copy.
- **Card data goes to the provider only** — `MoyasarTokenizationService` uses a bare `HttpBackend`
  (no interceptors, no cookie) and posts `save_only: true`. Nothing card-shaped may reach a Brooch
  origin, a log, or the error pipeline.
- **A provider redirect is not proof of payment.** `/onboarding/payment-return` reads only `id` off
  the query string and posts it to `…/payments/verify`; `status`/`message` are never read. A
  verified `Paid` charge shows the success screen immediately and is not followed by
  `GET /subscription-operations/{id}`. That GET is still how a charge still being decided, and a
  result URL opened with no provider id, is rendered.
- **Branch on flags, never on text or price arithmetic**: `isFree`, `isAvailable`, `requiresPayment`,
  `paymentState`, `status`, `canRetryPayment`, `isPayable`.
- **Resume from server state** (`GET /tenant`, `GET /subscriptions/current`), never from storage.
  `CheckoutStore` holds only two breadcrumbs (package id, operation id) plus the in-memory
  tokenization config — which is per attempt and never persisted.
- **`requiresReauthentication` is honoured and explained** — `OnboardingCompletion` signs the owner
  out and lands them on `/login?onboarded=1` with a "Payment successful" toast (`ToastService`).
  `App` owns that toast: a completed purchase is remembered (`OnboardedNotice`) and cleared only
  when the toast has been seen out, so it survives a 401 sign-out, `/session-expired` and the full
  page load to `completionUrl` — never "spend" the notice on first sight.
- **Renewal and package change** start on the workspace `/subscription` page (read: `subscription.subscriptions.read`;
  renew / continue / choose a package: `.manage`). Renewing is `POST /subscriptions` with the *current* package
  id; the server makes it a renewal from `GET /subscriptions/renewal-preview` rules (`canRenew`,
  `blockedReason`). The card step is `/subscription/payment` (outside `onboardingCompleteGuard`), and
  `CheckoutStore.flow` = `subscription` is what sends the shared `/onboarding/payment-*` result screens
  back to `/subscription` — the provider always returns to `/onboarding/payment-return`.
- Payment result routes sit **outside** `onboardingCompleteGuard`; a verified payment activates the
  tenant, and that guard would bounce the payer off their own result.
- The result screen's watch is bounded and never a dead end: polls after the first read go through
  `loadOperation(id, { background: true })` (off the loading bar and the banner); a read lost in
  transit is retried, never shown as "not found"; past the deadline the screen says it has stalled
  and hands "Check again" to the payer. Polling is still gated on `isOperationSettling` — never on
  elapsed time alone.
- Provider/tokenization failures bypass the HTTP pipeline, so they are published through
  `GlobalErrorService` via `clientError()` — never a page-local error panel.
