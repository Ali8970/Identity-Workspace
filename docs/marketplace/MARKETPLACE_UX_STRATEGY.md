# Marketplace UX strategy

Status: proposal, 2026-12-09. It follows `docs/UX-PRINCIPLES.md`, `docs/SHARED-UI.md`, the three loading layers in `AGENTS.md`, and the visual language of the Working space launcher.

## 1. Information architecture

```
Sidebar ─ عملك (Your work)
  ├─ مساحات العمل / Working space      /applications           (what we have)
  ├─ السوق / Marketplace               /marketplace            (what we can add)   ← NEW
  │     ├─ Browse (default)            /marketplace?type=&category=&price=&works=&q=&sort=
  │     ├─ Listing details             /marketplace/:slug
  │     │     ├─ Subscribe wizard      (dialog, ≤3 steps)
  │     │     ├─ Connect flow          (dialog → consent → return /marketplace/:slug?connected=1)
  │     │     └─ Request quote         (dialog form)
  │     └─ Installed                   /marketplace/installed?tab=subscriptions|connections|requests
  ├─ صلاحيتي / My access
  └─ الحساب / Account
الإدارة
  └─ الاشتراك / Subscription           /subscription           (billing truth; linked from Installed)
```

## 2. Decisions

| Question | Recommendation | Why |
|---|---|---|
| Hero section? | **No marketing hero.** A compact page header (title, subtitle, search), a "Demo data" banner while on mocks, then a **Featured** row | This is a working tool. The other pages use `app-page-header`. A hero pushes the content below the fold on laptops |
| Featured section? | **Yes**, one row of 3 larger cards curated by operators, then "Recommended for you" (based on the products the tenant owns) | Curated quality is the AppExchange and Shopify pattern. Recommendations raise conversion |
| Categories: horizontal or sidebar? | **Horizontal chips** under a **type segmented control** | The shell already has a left sidebar, and a second sidebar crowds RTL layouts. There are fewer than 12 categories |
| Separate tabs for Apps, Services, Integrations? | **One store with a type segmented control** (All · Brooch · Integrations · Services) | One search across everything. The type changes the call to action, not the store |
| Price on cards? | **Yes, a summary only**: "From 99 SAR/month", "Free", "Free trial", "Quote" | Price transparency is a top trust factor. The details page shows the full plans |
| Ratings and provider on cards? | **Provider plus badge: yes. Rating: only when real.** In the demo, a "Demo" pill sits next to the stars | Never present fake ratings as real (Shopify's anti-spam lesson) |
| Details: page, modal or panel? | **Dedicated page** `/marketplace/:slug` | It can be linked and shared, has room for screenshots, plans, permissions and FAQs, and works with the browser Back button. A drawer is for quick inspection of list rows (members), not rich product pages |
| Purchase flow? | **Dialog wizard of 3 steps**: Plan → Permissions & terms → Payment | UX-PRINCIPLES: "Wizard (≤3 steps)" for multi-decision creates |
| My Subscriptions page? | **Yes, "Installed"** inside Marketplace (tabs), with billing kept on `/subscription` | Owners need one place for states and actions. Billing stays in one place |

## 3. Main page (`/marketplace`)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ السوق                                            [🔍 ابحث في السوق…     ]│
│ أضف تطبيقات وتكاملات وخدمات لشركتك من مكان واحد.     [المثبتة (3) →]     │
├──────────────────────────────────────────────────────────────────────────┤
│ ⓘ بيانات تجريبية — المزوّدون والأسعار والتقييمات للعرض فقط.              │  ← demo banner
├──────────────────────────────────────────────────────────────────────────┤
│ مميّزة                                                                   │
│ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐                        │
│ │ [logo] cover │ │              │ │              │   ← 3 large cards     │
│ │ Name  ✓Brooch│ │              │ │              │                        │
│ └──────────────┘ └──────────────┘ └──────────────┘                        │
├──────────────────────────────────────────────────────────────────────────┤
│ ( الكل | تطبيقات بروش | تكاملات | خدمات )      ترتيب: [الأكثر شيوعاً ▾] │
│ [الكل][التواصل][المحاسبة][التوقيع][المدفوعات][التسويق][الذكاء الاصطناعي]…│
│ السعر: [مجاني][تجربة مجانية][مدفوع][عرض سعر]   يعمل مع: [RE MOS ▾]      │
├──────────────────────────────────────────────────────────────────────────┤
│ 12 نتيجة                                                                 │
│ ┌────────┐┌────────┐┌────────┐┌────────┐   ← responsive grid             │
│ │ card   ││ card   ││ card   ││ card   │                                 │
│ └────────┘└────────┘└────────┘└────────┘                                 │
└──────────────────────────────────────────────────────────────────────────┘
```

**Card anatomy:**

- A 48 px logo with the provider badge.
- The name (h3), and the provider ("by Brooch ✓" or "Partner name · Verified").
- A one-line value statement (2 lines max).
- "Works with" chips (MOS · SOS).
- Footer: price summary on the start side; status pill on the end side (Installed / Trial / Connected).
- The **whole card is one link** to details, with no nested buttons, so it stays accessible.
- The accent stripe reuses the `--app-*` tokens for Brooch items and a neutral colour for partners.

**Filters:**

- The type segmented control is `role="tablist"`-like buttons with `aria-pressed`, the same pattern as the Teams list/chart toggle.
- Chips are toggle buttons.
- The price and works-with filters use the existing `multi-select` / `list-filter-bar`.
- Every filter writes to the query string (`withComponentInputBinding`), so the URL can be shared.
- "Clear filters" appears when any filter is set.

**States:**

- **Loading:** `marketplace.skeleton.ts` mirrors the featured row and grid (the `<app-skeleton>` blocks).
- **Empty, no listings at all:** "The Marketplace is being prepared", with no call to action.
- **Empty, no match:** "No results for 'x'" with [Clear search] [Clear filters].
- **Error:** the global banner only (project rule). The grid keeps its last data.
- **Success** (after install or quote): a toast through `ToastService`, plus a status pill on the card.

## 4. Details page (`/marketplace/:slug`)

```
← السوق
┌──────────────────────────────────────────────────────────────────────┐
│ [logo] اسم التطبيق   ✓ شريك موثّق        [ اشترك الآن ]  ← primary    │
│ by Provider · ★4.6 (تجريبي) · يعمل مع RE MOS, RE SOS                 │
├───────────────────────────────────────────┬──────────────────────────┤
│ [screenshots carousel / cover]            │ الخطط                    │
│                                           │ ○ أساسي   99 ر.س/شهر     │
│ نظرة عامة                                 │ ● احترافي 199 ر.س/شهر    │
│ المشكلة التي يحلّها                        │ شهري | سنوي (وفّر 15%)   │
│ المزايا (✓ list)                           │ شامل الضريبة             │
│ كيف يعمل (1-2-3 steps)                     │ [ اشترك الآن ]           │
│ الصلاحيات المطلوبة                         ├──────────────────────────┤
│  • قراءة العقارات — لإنشاء العقود          │ المزوّد                   │
│  • إرسال الرسائل — لتنبيه المستأجرين       │ الدعم · الموقع · السياسة  │
│ متطلبات التكامل (OAuth / API key)          │ نوع التكامل: L2           │
│ الأسئلة الشائعة (disclosure)               │                          │
├───────────────────────────────────────────┴──────────────────────────┤
│ تطبيقات وخدمات ذات صلة  [card][card][card]                            │
└──────────────────────────────────────────────────────────────────────┘
```

- **Primary call to action, by state:**
  - Not installed: Subscribe / Start free trial / Connect / Request quote.
  - Installed: Open (for apps) / Manage.
  - Trial: Upgrade.
  - Needs attention: Reconnect.
  - Non-owner: a disabled area with "Only the company owner can add this" (verb-first copy, no dead button).
- **Layout:** on mobile the plans card moves under the overview, with a sticky bottom bar holding the price and the primary call to action.
- **Permissions:** each permission shows its human purpose (the Stripe pattern) and maps to the existing permission keys.

## 5. Subscribe wizard (dialog, owner)

| Step | Content | Notes |
|---|---|---|
| 1. Plan | Plan radio cards, monthly/annual toggle, trial notice, VAT-inclusive total **from the server** | Reuses the visual style of `subscription-package-plan` |
| 2. Permissions & terms | Scopes with purposes (partner apps), terms and refund policy checkbox, "what happens next" | No checkbox is pre-ticked |
| 3. Payment | **Demo:** a simulated card step (success / fail / pending toggles in mock config). **Real (M1):** the existing Moyasar tokenization and `/onboarding/payment-*` result screens with a new `CheckoutStore.flow = 'marketplace'` | The card form is never on a Brooch origin |
| Result | Success → "{App} is active" with [Open] [Go to Installed]. Fail → [Try again]. Pending → the watching screen | Focus goes to the result heading |

## 6. Connect flow (partner app, owner)

1. On the details page, click "Connect". A dialog summarises the scopes and what happens next ("You'll be asked to approve access").
2. **Real (M3):** a full-page redirect to the Brooch consent screen at `account…/oauth/consent?client_id…`, which shows the app, the tenant and the scopes. Approve or Deny, then a redirect to the partner, then back to `/marketplace/{slug}?connected=1`.
   **Demo:** an in-app simulated consent dialog.
3. A configuration step: partner-specific fields in a short form.
4. The state shows Connected, with Disconnect and Reconnect under Manage.

**Outbound (L3, e.g. WhatsApp):** "Connect" sends the owner to the partner's own OAuth page, *with Brooch as the client*. Where the partner has no OAuth, there's an API-key form whose key goes straight to the backend vault and is never shown again (masked `••••1234`).

## 7. Request a quote (service, owner)

A dialog form (Signal Forms) with: service (preselected), property (from RE MOS when owned, or free text) or city, preferred date, notes, contact person (prefilled with the owner). Submit → "Request sent. {Provider} usually replies within 2 days" → Installed → Requests.

## 8. Installed (`/marketplace/installed`)

```
المثبتة                                      [إدارة الفوترة → /subscription]
( الاشتراكات 3 | الاتصالات 2 | طلبات الخدمات 1 )
┌───────────────────────────────────────────────────────────────────────┐
│ [logo] AI Property Assistant   ● نشط   يتجدد 2027-01-09   [إدارة ▾]  │
│ [logo] E-sign                  ● تجربة — تنتهي خلال 5 أيام [ترقية]   │
│ [logo] Accounting              ● يُلغى في 2026-12-31       [استئناف]  │
└───────────────────────────────────────────────────────────────────────┘
```

- List rows (the "Page + list" pattern). Status pills come from one state map: Active, Trial, Pending payment, Grace, Cancels on…, Expired, Connected, Needs attention, Disconnected, Sent, Quoted…
- Non-owners see the same list read-only.
- **Empty states, one per tab:** "No subscriptions yet" with [Browse the Marketplace].

## 9. Provider / partner journey (outside the tenant SPA)

A **separate Partner Portal** app (recommended; M5). Partners are not tenants, and mixing partner admin into the tenant workspace confuses both audiences. The journey:

1. Registration and verification (commercial register, VAT, FAL licence where relevant, bank account for payouts).
2. Listing draft (content AR/EN, media, categories, works-with).
3. Pricing (plans, trial). Brooch billing or listing-only.
4. Technical: OAuth client, redirect URIs, scopes with purposes, webhook URL, test tenant.
5. Submission, then operator review (security checklist, content), then publish.
6. Analytics (views, installs, conversion, MRR), payouts statement, unpublish or retire.

Operator tasks (Administration app): curation, featured slots, fees, suspending a listing, refunds. The Service Providers screens already live in Administration and are extended for quotes.

## 10. Responsive, RTL and accessibility

- **Grid:** 1 column (<640 px), 2 (≥640), 3 (≥1024), 4 (≥1440). The featured row scrolls horizontally on mobile with scroll-snap.
- **Filter bar:** on mobile it collapses into "Filters (2)", which opens a bottom sheet (focus-trapped, using the existing `focus-trap`).
- **RTL:** logical properties throughout. Carousels reverse direction. Prices use locale formatting (`ar-SA` numerals follow the app's existing convention).
- **Focus:** the heading after navigation (the shell already does this). The wizard moves focus to each step heading. Toasts are polite live regions.
- **Contrast and AXE:** status pills always pair colour with text.

## 11. Copy rules (AR/EN parity)

- Verb-first calls to action: "اشترك الآن / Subscribe", "ابدأ التجربة المجانية / Start free trial", "اربط / Connect", "اطلب عرض سعر / Request a quote", "افتح / Open", "إدارة / Manage".
- Always say what happens next ("You won't be charged until the trial ends on {date}").
- Prices: "199 ر.س / شهرياً — شامل الضريبة". Never "Free" when a trial converts to paid. Say "Free for 14 days, then 199 SAR/month".
- Names: Marketplace = **"السوق"** (proposed; the alternative is "متجر التطبيقات"). This needs approval.
