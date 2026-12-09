import {
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { SessionStore } from '../../../core/auth/session.store';
import { isHandledApiError } from '../../../core/error/error.model';
import { LanguageService } from '../../../core/i18n/language.service';
import { formatDay } from '../../../shared/utils/format-date-time';
import { BillingPeriod, Installation, Listing, PurchaseResult } from '../models/marketplace.model';
import { annualSavingPercent, defaultPlanId } from '../models/marketplace-state';
import { MarketplaceStore } from '../services/marketplace.store';
import { ListingMark } from './listing-mark';
import { LocalizePipe } from './localize.pipe';
import { MarketplaceDialog, PRIMARY_BUTTON, SECONDARY_BUTTON } from './marketplace-dialog';
import { compactMoney } from './price-summary';

type Step = 'plan' | 'terms' | 'payment' | 'result';
type PayMethod = 'card' | 'applePay';

const STEPS = ['plan', 'terms', 'payment'] as const;
const STEP_LABELS: Record<(typeof STEPS)[number], string> = {
  plan: 'marketplace.subscribe.steps.plan',
  terms: 'marketplace.subscribe.steps.review',
  payment: 'marketplace.subscribe.steps.payment',
};
/** How often the "processing" line moves on while a payment is in flight. */
const PROCESSING_TICK_MS = 750;
const DAY_MS = 86_400_000;

/** Confetti around the success mark: the direction (px) and colour of each piece. */
const CONFETTI = [
  [-78, -46, '#22c55e'],
  [74, -52, '#3b82f6'],
  [-92, 8, '#f59e0b'],
  [90, 14, '#ec4899'],
  [-54, 58, '#8b5cf6'],
  [60, 54, '#14b8a6'],
  [-18, -80, '#f97316'],
  [24, 76, '#22c55e'],
  [-104, -22, '#3b82f6'],
  [102, -18, '#f59e0b'],
  [34, -84, '#8b5cf6'],
  [-30, 82, '#ec4899'],
].map(([x, y, colour]) => `--mp-x:${x}px;--mp-y:${y}px;background:${colour}`);

/**
 * Subscribe in at most three steps — plan, review & terms, payment — then the result.
 *
 * Prices are the catalogue's and shown only. In the demo the payment step shows a read-only
 * test card and charges nothing; in M1 it hands over to the existing Moyasar checkout. No card
 * number can ever be typed here: card data never touches a Brooch origin.
 */
@Component({
  selector: 'app-subscribe-dialog',
  imports: [TranslatePipe, RouterLink, ListingMark, LocalizePipe, MarketplaceDialog],
  template: `
    <app-marketplace-dialog
      dataUi="marketplace-subscribe-dialog"
      [heading]="'marketplace.subscribe.title' | translate: { name: (listing().name | localize) }"
      [lead]="
        step() === 'result'
          ? undefined
          : ('marketplace.subscribe.stepOf' | translate: { step: stepNumber(), total: 3 })
      "
      [busy]="busy()"
      (closed)="closed.emit()"
    >
      <div class="relative">
        @if (step() !== 'result') {
          <ol class="m-0 mb-5 flex list-none items-center gap-2 p-0" aria-hidden="true">
            @for (key of steps; track key; let i = $index; let last = $last) {
              <li [class]="stepItemClass(last)">
                <span [class]="stepDotClass(i + 1)">
                  @if (i + 1 < stepNumber()) {
                    <svg class="size-3.5" viewBox="0 0 16 16" fill="none">
                      <path
                        d="m3.5 8.5 3 3 6-7"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    </svg>
                  } @else {
                    {{ i + 1 }}
                  }
                </span>
                <span [class]="stepLabelClass(i + 1)">{{ stepLabels[key] | translate }}</span>
                @if (!last) {
                  <span
                    class="relative h-[3px] min-w-4 flex-1 overflow-hidden rounded-full bg-border-subtle"
                  >
                    <span
                      class="absolute inset-y-0 start-0 rounded-full bg-primary transition-[width] duration-500 ease-out motion-reduce:transition-none"
                      [style.width]="i + 1 < stepNumber() ? '100%' : '0%'"
                    ></span>
                  </span>
                }
              </li>
            }
          </ol>
        }

        @switch (step()) {
          @case ('plan') {
            <div class="animate-mp-rise motion-reduce:animate-none">
              <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h3 [id]="headingId" class="m-0 text-[15px] font-bold text-text" tabindex="-1">
                  {{ 'marketplace.subscribe.planHeading' | translate }}
                </h3>
                @if (hasAnnual()) {
                  <div
                    class="inline-flex rounded-full border-[1.468px] border-border-button bg-surface-muted p-1"
                    role="group"
                    [attr.aria-label]="'marketplace.subscribe.period' | translate"
                  >
                    @for (option of periods; track option) {
                      <button
                        type="button"
                        [class]="periodClass(option)"
                        [attr.aria-pressed]="period() === option"
                        (click)="period.set(option)"
                      >
                        {{ 'marketplace.subscribe.' + option | translate }}
                        @if (option === 'annual' && bestSaving() > 0) {
                          <span
                            class="rounded-full bg-success-bg px-1.5 text-[10px] leading-4 font-bold text-success-text"
                          >
                            −{{ bestSaving() }}%
                          </span>
                        }
                      </button>
                    }
                  </div>
                }
              </div>

              <div class="flex flex-col gap-3" role="radiogroup" [attr.aria-labelledby]="headingId">
                @for (plan of listing().plans; track plan.id) {
                  <label [class]="planClass(plan.id)">
                    <input
                      type="radio"
                      class="visually-hidden"
                      name="marketplace-plan"
                      [value]="plan.id"
                      [checked]="planId() === plan.id"
                      (change)="planId.set(plan.id)"
                    />
                    <span [class]="planRadioClass(plan.id)" aria-hidden="true">
                      <span [class]="planRadioDotClass(plan.id)"></span>
                    </span>
                    <span class="flex min-w-0 flex-1 flex-col gap-2">
                      <span class="flex flex-wrap items-start justify-between gap-2">
                        <span class="flex flex-wrap items-center gap-2">
                          <span class="text-[15px] font-bold text-text">{{
                            plan.name | localize
                          }}</span>
                          @if (plan.recommended) {
                            <span
                              class="rounded-full bg-info-bg px-2 py-0.5 text-[11px] font-semibold text-info-text"
                            >
                              {{ 'marketplace.subscribe.recommended' | translate }}
                            </span>
                          }
                        </span>
                        <span class="flex flex-col items-end text-end">
                          <bdi class="text-[17px] leading-6 font-bold text-text">{{
                            planAmount(plan.id)
                          }}</bdi>
                          <span class="text-[11px] text-text-muted">
                            {{
                              (period() === 'annual'
                                ? 'marketplace.subscribe.perYearShort'
                                : 'marketplace.subscribe.perMonthShort'
                              ) | translate
                            }}
                            @if (planSaving(plan.id) > 0) {
                              ·
                              <span class="font-semibold text-success-text">{{
                                'marketplace.subscribe.save'
                                  | translate: { percent: planSaving(plan.id) }
                              }}</span>
                            }
                          </span>
                        </span>
                      </span>
                      @if (plan.trialDays) {
                        <span
                          class="inline-flex w-fit items-center rounded-full bg-info-bg px-2 py-0.5 text-[11px] font-semibold text-info-text"
                        >
                          {{ 'marketplace.price.trial' | translate: { days: plan.trialDays } }}
                        </span>
                      }
                      <ul class="m-0 grid list-none gap-1 p-0 text-[12px] text-text-muted">
                        @for (highlight of plan.highlights; track $index) {
                          <li class="flex items-start gap-1.5">
                            <svg
                              class="mt-0.5 size-3.5 shrink-0 text-success"
                              viewBox="0 0 16 16"
                              fill="none"
                              aria-hidden="true"
                            >
                              <path
                                d="m3.5 8.5 3 3 6-7"
                                stroke="currentColor"
                                stroke-width="1.8"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                              />
                            </svg>
                            {{ highlight | localize }}
                          </li>
                        }
                      </ul>
                    </span>
                  </label>
                }
              </div>
            </div>
          }
          @case ('terms') {
            <div class="animate-mp-rise motion-reduce:animate-none">
              <h3 [id]="headingId" class="m-0 mb-3 text-[15px] font-bold text-text" tabindex="-1">
                {{ 'marketplace.subscribe.termsHeading' | translate }}
              </h3>
              @if (listing().permissions.length > 0) {
                <p class="m-0 mb-2 text-[13px] text-text-muted">
                  {{
                    'marketplace.subscribe.permissionsLead'
                      | translate: { provider: (listing().provider.name | localize) }
                  }}
                </p>
                <ul class="m-0 mb-4 flex list-none flex-col gap-2 p-0">
                  @for (permission of listing().permissions; track permission.key) {
                    <li
                      class="flex items-start gap-3 rounded-xl bg-surface-muted px-3 py-2.5 text-[13px]"
                    >
                      <span
                        class="grid size-7 shrink-0 place-items-center rounded-lg bg-surface text-info"
                        aria-hidden="true"
                      >
                        <svg class="size-4" viewBox="0 0 16 16" fill="none">
                          <path
                            d="M8 1.75 13.25 4v3.75c0 3.1-2.2 5.6-5.25 6.5-3.05-.9-5.25-3.4-5.25-6.5V4L8 1.75Z"
                            stroke="currentColor"
                            stroke-width="1.4"
                            stroke-linejoin="round"
                          />
                        </svg>
                      </span>
                      <span class="min-w-0">
                        <span class="block font-semibold text-text">{{
                          permission.label | localize
                        }}</span>
                        <span class="block text-text-muted">{{
                          permission.purpose | localize
                        }}</span>
                      </span>
                    </li>
                  }
                </ul>
              }
              <p
                class="m-0 mb-4 flex items-start gap-2.5 rounded-xl border-[1.468px] border-info/30 bg-info-bg px-3.5 py-3 text-[13px] leading-normal text-info-text"
              >
                <svg
                  class="mt-0.5 size-4 shrink-0"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle cx="8" cy="8" r="6.25" stroke="currentColor" stroke-width="1.5" />
                  <path
                    d="M8 7v4M8 5h.01"
                    stroke="currentColor"
                    stroke-width="1.5"
                    stroke-linecap="round"
                  />
                </svg>
                <span>{{ nextNote() }}</span>
              </p>
              <label
                class="flex cursor-pointer items-start gap-2.5 rounded-xl border-[1.468px] border-border-button px-3.5 py-3 text-[13px] text-text transition-colors hover:bg-surface-muted"
              >
                <input
                  type="checkbox"
                  class="mt-0.5 size-4 accent-primary"
                  [checked]="accepted()"
                  (change)="accepted.set($any($event.target).checked)"
                />
                <span>{{ 'marketplace.subscribe.accept' | translate }}</span>
              </label>
            </div>
          }
          @case ('payment') {
            <div class="flex animate-mp-rise flex-col gap-4 motion-reduce:animate-none">
              <h3 [id]="headingId" class="m-0 text-[15px] font-bold text-text" tabindex="-1">
                {{
                  (isTrial()
                    ? 'marketplace.subscribe.confirmHeading'
                    : 'marketplace.subscribe.paymentHeading'
                  ) | translate
                }}
              </h3>

              <section
                class="rounded-2xl border-[1.468px] border-border-button bg-surface-muted/60 p-4"
                [attr.aria-label]="'marketplace.subscribe.summary' | translate"
              >
                <div class="flex items-center gap-3">
                  <app-listing-mark [listing]="listing()" />
                  <div class="min-w-0 flex-1">
                    <p class="m-0 truncate text-[14px] font-bold text-text">
                      {{ listing().name | localize }}
                    </p>
                    <p class="m-0 text-[12px] text-text-muted">
                      {{ selectedPlan()?.name | localize }} ·
                      {{ 'marketplace.subscribe.' + period() | translate }}
                    </p>
                  </div>
                </div>
                <dl class="m-0 mt-4 grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-[13px]">
                  <dt class="text-text-muted">{{ 'marketplace.subscribe.plan' | translate }}</dt>
                  <dd class="m-0 text-text">
                    <bdi>{{ selectedPrice() }}</bdi>
                  </dd>
                  @if (isTrial()) {
                    <dt class="text-text-muted">
                      {{ 'marketplace.subscribe.afterTrial' | translate: { date: trialEndDay() } }}
                    </dt>
                    <dd class="m-0 text-text">
                      <bdi>{{ selectedPrice() }}</bdi>
                    </dd>
                  }
                  <dt class="text-text-muted">
                    {{ 'marketplace.subscribe.vatLine' | translate }}
                  </dt>
                  <dd class="m-0 text-text-muted">
                    {{ 'marketplace.subscribe.included' | translate }}
                  </dd>
                  <dt
                    class="mt-1 border-t border-dashed border-border-button pt-3 text-[14px] font-bold text-text"
                  >
                    {{
                      (isTrial() ? 'marketplace.subscribe.dueToday' : 'marketplace.subscribe.total')
                        | translate
                    }}
                  </dt>
                  <dd
                    class="m-0 mt-1 border-t border-dashed border-border-button pt-3 text-[18px] leading-6 font-bold text-text"
                    data-ui="marketplace-total"
                  >
                    <bdi>{{ isTrial() ? zeroPrice() : selectedPrice() }}</bdi>
                  </dd>
                </dl>
              </section>

              @if (!isTrial()) {
                <fieldset class="m-0 min-w-0 border-0 p-0">
                  <legend class="mb-2 p-0 text-[13px] font-bold text-text">
                    {{ 'marketplace.subscribe.method' | translate }}
                  </legend>
                  <div class="grid grid-cols-2 gap-2.5">
                    @for (option of methods; track option) {
                      <label [class]="methodClass(option)">
                        <input
                          type="radio"
                          class="visually-hidden"
                          name="marketplace-pay-method"
                          [checked]="method() === option"
                          (change)="method.set(option)"
                        />
                        @if (option === 'card') {
                          <svg
                            class="size-5 shrink-0"
                            viewBox="0 0 20 20"
                            fill="none"
                            aria-hidden="true"
                          >
                            <rect
                              x="2"
                              y="4.5"
                              width="16"
                              height="11"
                              rx="2"
                              stroke="currentColor"
                              stroke-width="1.5"
                            />
                            <path
                              d="M2 8h16M5 12.5h3"
                              stroke="currentColor"
                              stroke-width="1.5"
                              stroke-linecap="round"
                            />
                          </svg>
                          <span class="flex min-w-0 flex-col gap-0.5">
                            <span class="text-[13px] font-semibold">
                              {{ 'marketplace.subscribe.methodCard' | translate }}
                            </span>
                            <span
                              class="flex gap-1 text-[9px] font-extrabold tracking-wide"
                              dir="ltr"
                              aria-hidden="true"
                            >
                              <span class="rounded bg-surface-muted px-1 text-[#00857c]">mada</span>
                              <span
                                class="rounded bg-surface-muted px-1 text-[#1a1f71] dark:text-[#9aa6ff]"
                                >VISA</span
                              >
                              <span
                                class="rounded bg-surface-muted px-1 text-[#c4001a] dark:text-[#ff8a8a]"
                                >MC</span
                              >
                            </span>
                          </span>
                        } @else {
                          <span
                            class="grid h-5 shrink-0 place-items-center rounded bg-black px-1.5 text-[10px] font-bold text-white"
                            dir="ltr"
                            aria-hidden="true"
                            >Pay</span
                          >
                          <span class="text-[13px] font-semibold" dir="ltr">Apple Pay</span>
                        }
                      </label>
                    }
                  </div>
                </fieldset>

                @if (method() === 'card') {
                  <div
                    class="relative mx-auto aspect-[1.586] w-full max-w-[320px] animate-mp-rise overflow-hidden rounded-2xl p-5 text-white shadow-[0_18px_40px_-18px_rgba(20,50,92,0.65)] motion-reduce:animate-none"
                    style="background: linear-gradient(135deg, #1e3a8a 0%, #4338ca 50%, #14325c 100%)"
                    role="img"
                    [attr.aria-label]="'marketplace.subscribe.demoCardLabel' | translate"
                  >
                    <span
                      class="pointer-events-none absolute inset-y-0 start-0 w-1/3 -skew-x-12 animate-mp-sheen bg-linear-to-r from-transparent via-white/20 to-transparent motion-reduce:animate-none"
                      aria-hidden="true"
                    ></span>
                    <span
                      class="absolute -end-10 -top-12 size-40 rounded-full bg-white/10"
                      aria-hidden="true"
                    ></span>
                    <div class="relative flex h-full flex-col justify-between" dir="ltr">
                      <div class="flex items-start justify-between">
                        <span
                          class="h-7 w-10 rounded-md bg-linear-to-br from-[#f5d77a] to-[#c99a2e]"
                          aria-hidden="true"
                        ></span>
                        <span
                          class="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase"
                        >
                          {{ 'marketplace.subscribe.demoCard' | translate }}
                        </span>
                      </div>
                      <p class="m-0 font-mono text-[17px] tracking-[0.18em]">•••• •••• •••• 1111</p>
                      <div class="flex items-end justify-between text-[11px]">
                        <span class="flex min-w-0 flex-col">
                          <span class="text-[9px] tracking-wider uppercase opacity-70"
                            >Card holder</span
                          >
                          <span class="truncate font-semibold tracking-wide uppercase">{{
                            holderName()
                          }}</span>
                        </span>
                        <span class="flex flex-col items-end">
                          <span class="text-[9px] tracking-wider uppercase opacity-70"
                            >Expires</span
                          >
                          <span class="font-semibold">12/29</span>
                        </span>
                      </div>
                    </div>
                  </div>
                }

                <p class="m-0 flex items-start gap-2 text-[12px] leading-normal text-text-muted">
                  <svg
                    class="mt-0.5 size-4 shrink-0 text-success"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <rect
                      x="3"
                      y="7"
                      width="10"
                      height="7"
                      rx="1.5"
                      stroke="currentColor"
                      stroke-width="1.5"
                    />
                    <path
                      d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"
                      stroke="currentColor"
                      stroke-width="1.5"
                    />
                  </svg>
                  <span>{{ 'marketplace.subscribe.securedBy' | translate }}</span>
                </p>
              }

              @if (store.isDemo) {
                <p class="m-0 rounded-lg bg-warning-bg px-3 py-2 text-[12px] text-warning-text">
                  {{ 'marketplace.subscribe.demoPayment' | translate }}
                </p>
              }
            </div>
          }
          @case ('result') {
            <div class="flex flex-col items-center gap-3 py-3 text-center" role="status">
              <div class="relative grid size-24 place-items-center">
                @switch (result()?.outcome) {
                  @case ('success') {
                    @for (piece of confetti; track $index) {
                      <span
                        class="absolute size-2 animate-mp-burst rounded-[2px] motion-reduce:hidden"
                        [style]="piece"
                        aria-hidden="true"
                      ></span>
                    }
                    <span
                      class="grid size-[72px] animate-mp-pop place-items-center rounded-full bg-success-bg text-success motion-reduce:animate-none"
                    >
                      <svg class="size-10" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          class="animate-mp-draw motion-reduce:animate-none"
                          d="m5 12.5 4.5 4.5L19 7.5"
                          pathLength="1"
                          stroke="currentColor"
                          stroke-width="2.6"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          stroke-dasharray="1"
                        />
                      </svg>
                    </span>
                  }
                  @case ('pending') {
                    <span
                      class="absolute size-[72px] animate-mp-pulse-ring rounded-full bg-warning/30 motion-reduce:hidden"
                      aria-hidden="true"
                    ></span>
                    <span
                      class="relative grid size-[72px] animate-mp-pop place-items-center rounded-full bg-warning-bg text-warning-text motion-reduce:animate-none"
                    >
                      <svg class="size-9" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <circle cx="12" cy="12" r="8.25" stroke="currentColor" stroke-width="2" />
                        <path
                          d="M12 7.5V12l3 2"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                        />
                      </svg>
                    </span>
                  }
                  @default {
                    <span
                      class="grid size-[72px] animate-mp-shake place-items-center rounded-full bg-danger-bg text-danger motion-reduce:animate-none"
                    >
                      <svg class="size-9" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          class="animate-mp-draw motion-reduce:animate-none"
                          d="m7 7 10 10M17 7 7 17"
                          pathLength="1"
                          stroke="currentColor"
                          stroke-width="2.6"
                          stroke-linecap="round"
                          stroke-dasharray="1"
                        />
                      </svg>
                    </span>
                  }
                }
              </div>

              <h3
                [id]="headingId"
                class="m-0 animate-mp-rise text-[18px] font-bold text-text motion-reduce:animate-none"
                tabindex="-1"
              >
                @switch (result()?.outcome) {
                  @case ('success') {
                    {{
                      (result()?.installation?.status === 'trial'
                        ? 'marketplace.subscribe.trialStarted'
                        : 'marketplace.subscribe.success'
                      ) | translate: { name: (listing().name | localize) }
                    }}
                  }
                  @case ('pending') {
                    {{ 'marketplace.subscribe.pending' | translate }}
                  }
                  @default {
                    {{ 'marketplace.subscribe.failed' | translate }}
                  }
                }
              </h3>
              <p class="m-0 max-w-[42ch] text-[13px] leading-normal text-text-muted">
                @switch (result()?.outcome) {
                  @case ('success') {
                    {{
                      (needsConnection()
                        ? 'marketplace.subscribe.successConnect'
                        : 'marketplace.subscribe.successBody'
                      ) | translate
                    }}
                  }
                  @case ('pending') {
                    {{ 'marketplace.subscribe.pendingBody' | translate }}
                  }
                  @default {
                    {{ 'marketplace.subscribe.failedBody' | translate }}
                  }
                }
              </p>

              @if (receipt(); as installation) {
                <dl
                  class="m-0 mt-2 grid w-full max-w-[360px] animate-mp-rise grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-2xl border-[1.468px] border-dashed border-border-button p-4 text-start text-[13px] [animation-delay:240ms] motion-reduce:animate-none"
                  [attr.aria-label]="'marketplace.subscribe.receipt.title' | translate"
                >
                  <dt class="text-text-muted">
                    {{
                      (installation.status === 'trial'
                        ? 'marketplace.subscribe.dueToday'
                        : 'marketplace.subscribe.receipt.paid'
                      ) | translate
                    }}
                  </dt>
                  <dd class="m-0 text-end font-bold text-text">
                    <bdi>{{ installation.status === 'trial' ? zeroPrice() : selectedPrice() }}</bdi>
                  </dd>
                  <dt class="text-text-muted">{{ 'marketplace.subscribe.plan' | translate }}</dt>
                  <dd class="m-0 text-end text-text">
                    {{ selectedPlan()?.name | localize }} ·
                    {{ 'marketplace.subscribe.' + period() | translate }}
                  </dd>
                  @if (installation.periodEnd) {
                    <dt class="text-text-muted">
                      {{
                        (installation.status === 'trial'
                          ? 'marketplace.subscribe.receipt.trialEnds'
                          : 'marketplace.subscribe.receipt.renews'
                        ) | translate
                      }}
                    </dt>
                    <dd class="m-0 text-end text-text">{{ day(installation.periodEnd) }}</dd>
                  }
                  <dt class="text-text-muted">
                    {{ 'marketplace.subscribe.receipt.reference' | translate }}
                  </dt>
                  <dd class="m-0 text-end font-mono text-[12px] text-text" dir="ltr">
                    {{ installation.id.toUpperCase() }}
                  </dd>
                </dl>
              }
            </div>
          }
        }

        @if (busy() && step() === 'payment') {
          <div
            class="absolute inset-0 z-20 flex animate-mp-rise flex-col items-center justify-center gap-4 rounded-xl bg-surface/90 backdrop-blur-[2px] motion-reduce:animate-none"
            role="status"
            aria-live="polite"
          >
            <span class="relative grid size-16 place-items-center">
              <span
                class="absolute inset-0 animate-mp-pulse-ring rounded-full bg-primary/20 motion-reduce:hidden"
                aria-hidden="true"
              ></span>
              <span
                class="absolute inset-0 animate-spin rounded-full border-[3px] border-primary/15 border-t-primary motion-reduce:animate-none"
                aria-hidden="true"
              ></span>
              <svg class="size-6 text-primary" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <rect
                  x="3"
                  y="7"
                  width="10"
                  height="7"
                  rx="1.5"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
                <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" stroke-width="1.5" />
              </svg>
            </span>
            <div class="grid w-full px-4 text-center">
              @for (key of processingSteps(); track key; let i = $index) {
                <p [class]="processingLineClass(i)" [attr.aria-hidden]="i !== processingShown()">
                  {{ key | translate: { name: (listing().name | localize) } }}
                </p>
              }
            </div>
            <span class="flex gap-1.5" aria-hidden="true">
              @for (key of processingSteps(); track key; let i = $index) {
                <span [class]="processingDotClass(i)"></span>
              }
            </span>
          </div>
        }
      </div>

      <div dialogFooter class="flex w-full flex-wrap items-center justify-between gap-2">
        @switch (step()) {
          @case ('plan') {
            <button type="button" [class]="secondary" (click)="closed.emit()">
              {{ 'common.cancel' | translate }}
            </button>
            <button type="button" [class]="primary" [disabled]="!planId()" (click)="go('terms')">
              {{ 'marketplace.subscribe.next' | translate }}
            </button>
          }
          @case ('terms') {
            <button type="button" [class]="secondary" (click)="go('plan')">
              {{ 'marketplace.subscribe.back' | translate }}
            </button>
            <button
              type="button"
              [class]="primary"
              [disabled]="!accepted()"
              (click)="go('payment')"
            >
              {{ 'marketplace.subscribe.next' | translate }}
            </button>
          }
          @case ('payment') {
            <button type="button" [class]="secondary" [disabled]="busy()" (click)="go('terms')">
              {{ 'marketplace.subscribe.back' | translate }}
            </button>
            <button
              type="button"
              [class]="payButtonClass()"
              [disabled]="busy()"
              [attr.aria-busy]="busy()"
              (click)="pay()"
            >
              @if (!isTrial()) {
                <svg class="size-4" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <rect
                    x="3"
                    y="7"
                    width="10"
                    height="7"
                    rx="1.5"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                  <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" stroke-width="1.5" />
                </svg>
              }
              @if (busy()) {
                {{ 'common.working' | translate }}
              } @else if (isTrial()) {
                {{ 'marketplace.subscribe.startTrial' | translate }}
              } @else if (method() === 'applePay') {
                {{ 'marketplace.subscribe.payWithApple' | translate: { price: selectedPrice() } }}
              } @else {
                {{ 'marketplace.subscribe.pay' | translate: { price: selectedPrice() } }}
              }
            </button>
          }
          @case ('result') {
            @switch (result()?.outcome) {
              @case ('success') {
                <a routerLink="/marketplace/installed" [class]="secondary" (click)="closed.emit()">
                  {{ 'marketplace.subscribe.goInstalled' | translate }}
                </a>
                <button type="button" [class]="primary" (click)="finish()">
                  {{
                    (needsConnection()
                      ? 'marketplace.action.connect'
                      : 'marketplace.subscribe.done'
                    ) | translate
                  }}
                </button>
              }
              @case ('pending') {
                <button type="button" [class]="secondary" (click)="closed.emit()">
                  {{ 'common.close' | translate }}
                </button>
                <button
                  type="button"
                  [class]="primary"
                  [disabled]="busy()"
                  [attr.aria-busy]="busy()"
                  (click)="checkAgain()"
                >
                  {{ (busy() ? 'common.working' : 'marketplace.subscribe.checkAgain') | translate }}
                </button>
              }
              @default {
                <button type="button" [class]="secondary" (click)="closed.emit()">
                  {{ 'common.cancel' | translate }}
                </button>
                <button type="button" [class]="primary" (click)="go('payment')">
                  {{ 'common.retry' | translate }}
                </button>
              }
            }
          }
        }
      </div>
    </app-marketplace-dialog>
  `,
})
export class SubscribeDialog {
  protected readonly store = inject(MarketplaceStore);
  private readonly session = inject(SessionStore);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  private readonly injector = inject(Injector);

  readonly listing = input.required<Listing>();
  /** An installation whose payment is still being confirmed: open straight on the result. */
  readonly pendingInstallation = input<Installation | null>(null);

  readonly closed = output<void>();
  /** Subscribed; `connect` is true when the owner chose to connect it next. */
  readonly completed = output<{ connect: boolean }>();

  protected readonly primary = PRIMARY_BUTTON;
  protected readonly secondary = SECONDARY_BUTTON;
  protected readonly periods: readonly BillingPeriod[] = ['monthly', 'annual'];
  protected readonly methods: readonly PayMethod[] = ['card', 'applePay'];
  protected readonly steps = STEPS;
  protected readonly stepLabels = STEP_LABELS;
  protected readonly confetti = CONFETTI;
  protected readonly headingId = 'marketplace-subscribe-step';

  protected readonly step = linkedSignal<Step>(() =>
    this.pendingInstallation() ? 'result' : 'plan',
  );
  protected readonly planId = linkedSignal(() => defaultPlanId(this.listing()));
  protected readonly period = signal<BillingPeriod>('monthly');
  protected readonly method = signal<PayMethod>('card');
  protected readonly accepted = signal(false);
  protected readonly busy = signal(false);
  protected readonly processingIndex = signal(0);
  protected readonly result = linkedSignal<PurchaseResult | null>(() => {
    const pending = this.pendingInstallation();
    return pending ? { outcome: 'pending', installation: pending } : null;
  });

  private processingTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly stepNumber = computed(
    () => ({ plan: 1, terms: 2, payment: 3, result: 3 })[this.step()],
  );
  protected readonly selectedPlan = computed(
    () => this.listing().plans.find((plan) => plan.id === this.planId()) ?? null,
  );
  protected readonly hasAnnual = computed(() =>
    this.listing().plans.some((p) => p.annualPrice !== null),
  );
  protected readonly bestSaving = computed(() =>
    Math.max(
      0,
      ...this.listing().plans.map((p) => annualSavingPercent(p.monthlyPrice, p.annualPrice)),
    ),
  );
  protected readonly isTrial = computed(() => (this.selectedPlan()?.trialDays ?? 0) > 0);
  protected readonly selectedPrice = computed(() => {
    const plan = this.selectedPlan();
    if (!plan) {
      return '';
    }
    const amount = this.period() === 'annual' ? plan.annualPrice : plan.monthlyPrice;
    return amount === null ? '' : this.money(amount);
  });
  protected readonly zeroPrice = computed(() => this.money(0));
  protected readonly needsConnection = computed(
    () => this.result()?.installation?.connection === 'notConnected',
  );
  /** The receipt shows only for a settled success. */
  protected readonly receipt = computed(() => {
    const result = this.result();
    return result?.outcome === 'success' ? result.installation : null;
  });
  protected readonly trialEndDay = computed(() => {
    const days = this.selectedPlan()?.trialDays ?? 0;
    return this.day(new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10));
  });
  /** The demo card carries the signed-in person's own name. */
  protected readonly holderName = computed(() => {
    const user = this.session.current()?.user;
    return (user?.nameEn || user?.nameAr || 'Brooch').slice(0, 24);
  });

  protected readonly processingSteps = computed(() =>
    this.isTrial()
      ? ['marketplace.subscribe.processing.secure', 'marketplace.subscribe.processing.trial']
      : [
          'marketplace.subscribe.processing.secure',
          'marketplace.subscribe.processing.bank',
          'marketplace.subscribe.processing.activate',
        ],
  );
  /** The line on show: the last one stays up until the answer arrives. */
  protected readonly processingShown = computed(() =>
    Math.min(this.processingIndex(), this.processingSteps().length - 1),
  );

  /** "What happens next" — always said before anything is confirmed. */
  protected readonly nextNote = computed(() => {
    const plan = this.selectedPlan();
    const price = this.selectedPrice();
    const key =
      this.period() === 'annual'
        ? 'marketplace.subscribe.perYear'
        : 'marketplace.subscribe.perMonth';
    const recurring = this.translate.instant(key, { price });
    return plan?.trialDays
      ? this.translate.instant('marketplace.subscribe.nextTrial', {
          days: plan.trialDays,
          recurring,
        })
      : this.translate.instant('marketplace.subscribe.nextPaid', { recurring });
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopProcessing());
  }

  protected stepItemClass(last: boolean): string {
    return last ? 'flex min-w-0 items-center gap-2' : 'flex min-w-0 flex-1 items-center gap-2';
  }

  protected stepDotClass(index: number): string {
    const base =
      'grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-bold transition-all duration-300';
    const current = this.stepNumber();
    if (index < current) {
      return `${base} bg-primary text-on-primary`;
    }
    return index === current
      ? `${base} bg-primary text-on-primary ring-4 ring-primary/15`
      : `${base} border-[1.468px] border-border-button bg-surface text-text-muted`;
  }

  protected stepLabelClass(index: number): string {
    const base = 'truncate text-[12px] font-semibold transition-colors max-w480:hidden';
    return index <= this.stepNumber() ? `${base} text-text` : `${base} text-text-muted`;
  }

  protected periodClass(option: BillingPeriod): string {
    const base =
      'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border-0 px-3.5 text-[12px] font-semibold transition-all duration-200';
    return this.period() === option
      ? `${base} bg-surface text-text shadow-[var(--shadow-app-card)]`
      : `${base} bg-transparent text-text-muted hover:text-text`;
  }

  protected planClass(planId: string): string {
    const base =
      'relative flex cursor-pointer items-start gap-3 rounded-2xl border-[1.468px] p-4 transition-all duration-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus';
    return this.planId() === planId
      ? `${base} border-primary bg-primary-light/40 shadow-[0_8px_24px_-14px_rgba(37,99,235,0.55)]`
      : `${base} border-border-button bg-surface hover:border-primary/40`;
  }

  protected planRadioClass(planId: string): string {
    const base =
      'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors duration-200';
    return this.planId() === planId
      ? `${base} border-primary bg-primary`
      : `${base} border-border-button bg-surface`;
  }

  protected planRadioDotClass(planId: string): string {
    const base = 'size-2 rounded-full bg-on-primary transition-transform duration-200';
    return this.planId() === planId ? base : `${base} scale-0`;
  }

  protected methodClass(option: PayMethod): string {
    const base =
      'flex cursor-pointer items-center gap-2.5 rounded-xl border-[1.468px] px-3 py-2.5 text-text transition-all duration-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus';
    return this.method() === option
      ? `${base} border-primary bg-primary-light/40 ring-2 ring-primary/15`
      : `${base} border-border-button bg-surface hover:border-primary/40`;
  }

  /** All lines share one grid cell; the current one fades up, the others fade away. */
  protected processingLineClass(index: number): string {
    const base =
      'm-0 [grid-area:1/1] text-[14px] font-semibold text-text transition-[opacity,translate] duration-300 motion-reduce:transition-none';
    const shown = this.processingShown();
    if (index === shown) {
      return `${base} translate-y-0 opacity-100`;
    }
    return index < shown ? `${base} -translate-y-2 opacity-0` : `${base} translate-y-2 opacity-0`;
  }

  protected processingDotClass(index: number): string {
    const base = 'h-1.5 rounded-full transition-all duration-300';
    return index <= this.processingIndex()
      ? `${base} w-5 bg-primary`
      : `${base} w-1.5 bg-border-button`;
  }

  protected payButtonClass(): string {
    return !this.isTrial() && this.method() === 'applePay'
      ? 'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border-0 bg-black px-4 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50'
      : this.primary;
  }

  protected planAmount(planId: string): string {
    const plan = this.listing().plans.find((p) => p.id === planId);
    if (!plan) {
      return '';
    }
    const amount = this.period() === 'annual' ? plan.annualPrice : plan.monthlyPrice;
    return amount === null ? '' : this.money(amount);
  }

  protected planSaving(planId: string): number {
    const plan = this.listing().plans.find((p) => p.id === planId);
    return plan && this.period() === 'annual'
      ? annualSavingPercent(plan.monthlyPrice, plan.annualPrice)
      : 0;
  }

  protected day(iso: string): string {
    return formatDay(iso, this.language.current()) ?? '';
  }

  protected go(step: Step): void {
    this.step.set(step);
    this.focusHeading();
  }

  protected async pay(): Promise<void> {
    const planId = this.planId();
    if (!planId || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.startProcessing();
    try {
      this.result.set(
        await this.store.subscribe({ listingId: this.listing().id, planId, period: this.period() }),
      );
      this.go('result');
    } catch (error: unknown) {
      if (!isHandledApiError(error)) {
        throw error;
      }
    } finally {
      this.stopProcessing();
      this.busy.set(false);
    }
  }

  protected async checkAgain(): Promise<void> {
    const installation = this.result()?.installation;
    if (!installation || this.busy()) {
      return;
    }
    this.busy.set(true);
    try {
      this.result.set(await this.store.checkPayment(installation.id));
      this.focusHeading();
    } catch (error: unknown) {
      if (!isHandledApiError(error)) {
        throw error;
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected finish(): void {
    this.completed.emit({ connect: this.needsConnection() });
  }

  private startProcessing(): void {
    this.processingIndex.set(0);
    this.processingTimer = setInterval(
      () => this.processingIndex.update((i) => i + 1),
      PROCESSING_TICK_MS,
    );
  }

  private stopProcessing(): void {
    if (this.processingTimer) {
      clearInterval(this.processingTimer);
      this.processingTimer = null;
    }
  }

  private money(amount: number): string {
    return compactMoney(amount, this.listing().currency, this.language.current());
  }

  private focusHeading(): void {
    afterNextRender(() => document.getElementById(this.headingId)?.focus(), {
      injector: this.injector,
    });
  }
}
