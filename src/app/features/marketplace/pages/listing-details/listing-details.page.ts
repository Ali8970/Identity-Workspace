import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { isHandledApiError } from '../../../../core/error/error.model';
import { LanguageService } from '../../../../core/i18n/language.service';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { skeletonState } from '../../../../shared/ui/skeleton/skeleton-state';
import { ToastService } from '../../../../shared/ui/toast/toast.service';
import { ConnectionState, Listing, PricingPlan } from '../../models/marketplace.model';
import { installationPill, primaryAction } from '../../models/marketplace-state';
import { MarketplaceStore } from '../../services/marketplace.store';
import { ConnectDialog } from '../../ui/connect-dialog';
import { ListingCard } from '../../ui/listing-card';
import { ListingMark } from '../../ui/listing-mark';
import { ListingTypeIcon } from '../../ui/listing-type-icon';
import { LocalizePipe } from '../../ui/localize.pipe';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '../../ui/marketplace-dialog';
import { PriceSummary, compactMoney } from '../../ui/price-summary';
import { ProviderLine } from '../../ui/provider-line';
import { QuoteDialog } from '../../ui/quote-dialog';
import { StatusPillView } from '../../ui/status-pill';
import { SubscribeDialog } from '../../ui/subscribe-dialog';
import { ListingDetailsSkeleton } from './listing-details.skeleton';

type DialogKind = 'subscribe' | 'connect' | 'quote' | 'pending';
type SectionId = 'overview' | 'features' | 'steps' | 'permissions' | 'faq';

const SECTION_LABELS: Record<SectionId, string> = {
  overview: 'marketplace.details.overview',
  features: 'marketplace.details.features',
  steps: 'marketplace.details.howItWorks',
  permissions: 'marketplace.details.permissions',
  faq: 'marketplace.details.faq',
};
/** Where a section counts as "current": just under the sticky app header. */
const SPY_OFFSET_PX = 120;

/** `/marketplace/:slug` — everything needed to decide, and the one action that fits. */
@Component({
  selector: 'app-listing-details-page',
  imports: [
    TranslatePipe,
    RouterLink,
    EmptyState,
    ListingCard,
    ListingMark,
    ListingTypeIcon,
    LocalizePipe,
    PriceSummary,
    ProviderLine,
    StatusPillView,
    SubscribeDialog,
    ConnectDialog,
    QuoteDialog,
    ListingDetailsSkeleton,
  ],
  host: { '(window:scroll)': 'onScroll()' },
  template: `
    <div class="flex flex-col gap-6">
      @if (showSkeleton()) {
        <app-listing-details-skeleton [label]="'marketplace.loading' | translate" />
      } @else if (listing(); as item) {
        <nav [attr.aria-label]="'marketplace.details.breadcrumb' | translate">
          <ol class="m-0 flex list-none flex-wrap items-center gap-1.5 p-0 text-[13px]">
            <li>
              <a
                routerLink="/marketplace"
                class="font-semibold text-text-muted no-underline hover:text-primary"
              >
                {{ 'marketplace.title' | translate }}
              </a>
            </li>
            <li class="text-text-muted" aria-hidden="true">
              <svg class="size-3.5 rtl:-scale-x-100" viewBox="0 0 16 16" fill="none">
                <path
                  d="m6 3 5 5-5 5"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </li>
            <li>
              <a
                class="font-semibold text-text-muted no-underline hover:text-primary"
                routerLink="/marketplace"
                [queryParams]="{ category: item.category }"
              >
                {{ 'marketplace.category.' + item.category | translate }}
              </a>
            </li>
            <li class="text-text-muted" aria-hidden="true">
              <svg class="size-3.5 rtl:-scale-x-100" viewBox="0 0 16 16" fill="none">
                <path
                  d="m6 3 5 5-5 5"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </li>
            <li class="font-semibold text-text" aria-current="page">{{ item.name | localize }}</li>
          </ol>
        </nav>

        <header
          class="animate-mp-rise overflow-hidden rounded-[20px] border-[1.468px] border-border-button bg-surface shadow-[var(--shadow-app-card)] motion-reduce:animate-none"
        >
          <div
            class="relative h-[132px] overflow-hidden max-w768:h-[108px]"
            [style.background]="banner()"
          >
            <span
              class="absolute -end-12 -top-16 size-64 rounded-full bg-white/10"
              aria-hidden="true"
            ></span>
            <span
              class="absolute end-1/3 -bottom-24 size-52 rounded-full bg-white/10"
              aria-hidden="true"
            ></span>
            <span
              class="absolute start-1/4 -top-10 size-24 rounded-full bg-white/5"
              aria-hidden="true"
            ></span>
            <div class="relative flex flex-wrap items-start justify-between gap-2 p-5">
              <span class="flex flex-wrap items-center gap-1.5">
                @if (item.featured) {
                  <span [class]="glassBadge">
                    <svg class="size-3" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                      <path
                        d="m8 1.5 1.9 4.1 4.6.5-3.4 3.1 1 4.4L8 11.4l-4.1 2.2 1-4.4L1.5 6.1l4.6-.5L8 1.5Z"
                      />
                    </svg>
                    {{ 'marketplace.featuredBadge' | translate }}
                  </span>
                }
                <span [class]="glassBadge">
                  <app-listing-type-icon class="[&_svg]:size-3" [type]="item.type" />
                  {{ 'marketplace.typeBadge.' + item.type | translate }}
                </span>
              </span>
              @if (pill(); as status) {
                <app-status-pill [pill]="status" />
              }
            </div>
          </div>

          <div class="px-6 pb-6 max-w768:px-4 max-w768:pb-5">
            <span
              class="relative z-10 -mt-12 inline-flex rounded-[18px] bg-surface p-1.5 shadow-[var(--shadow-app-card)] max-w768:-mt-10"
            >
              <app-listing-mark
                class="[&>span]:size-20 [&>span]:text-[22px]"
                [listing]="item"
                [large]="true"
              />
            </span>
            <h1
              class="m-0 mt-3 text-[28px] leading-[1.25] font-extrabold tracking-[-0.4px] text-text max-w768:text-[22px]"
              id="main-content-header"
              tabindex="-1"
            >
              {{ item.name | localize }}
            </h1>
            <app-provider-line class="mt-1.5 text-[13px]" [listing]="item" [showCategory]="true" />
            <p class="mt-3 mb-0 max-w-[68ch] text-[15px] leading-relaxed text-text-muted">
              {{ item.tagline | localize }}
            </p>

            <dl
              class="m-0 mt-5 grid grid-cols-4 gap-3 max-w1024:grid-cols-2"
              [attr.aria-label]="'marketplace.details.facts.label' | translate"
            >
              @for (fact of facts(); track fact.key; let i = $index) {
                <div
                  class="flex animate-mp-rise items-center gap-3 rounded-xl bg-surface-muted px-3.5 py-3 motion-reduce:animate-none"
                  [style.animation-delay]="80 + i * 60 + 'ms'"
                >
                  <span
                    class="grid size-9 shrink-0 place-items-center rounded-[10px] bg-surface text-info shadow-[var(--shadow-app-card)]"
                    aria-hidden="true"
                  >
                    @switch (fact.key) {
                      @case ('price') {
                        <svg class="size-[18px]" viewBox="0 0 20 20" fill="none">
                          <path
                            d="M3 10.5V4.25C3 3.56 3.56 3 4.25 3h6.25l6.5 6.5-7.5 7.5L3 10.5Z"
                            stroke="currentColor"
                            stroke-width="1.5"
                            stroke-linejoin="round"
                          />
                          <circle cx="7" cy="7" r="1.25" fill="currentColor" />
                        </svg>
                      }
                      @case ('trial') {
                        <svg class="size-[18px]" viewBox="0 0 20 20" fill="none">
                          <circle
                            cx="10"
                            cy="10.5"
                            r="6.5"
                            stroke="currentColor"
                            stroke-width="1.5"
                          />
                          <path
                            d="M10 7v3.5l2.25 1.5M8 2.5h4"
                            stroke="currentColor"
                            stroke-width="1.5"
                            stroke-linecap="round"
                          />
                        </svg>
                      }
                      @case ('setup') {
                        <svg class="size-[18px]" viewBox="0 0 20 20" fill="none">
                          <path
                            d="M7.5 3v4M12.5 3v4M5.5 7h9v2.75a4.5 4.5 0 0 1-9 0V7ZM10 14.25V17"
                            stroke="currentColor"
                            stroke-width="1.5"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                          />
                        </svg>
                      }
                      @default {
                        <svg class="size-[18px]" viewBox="0 0 20 20" fill="none">
                          <path
                            d="M3.5 3.5h5v5h-5zM11.5 3.5h5v5h-5zM3.5 11.5h5v5h-5zM11.5 11.5h5v5h-5z"
                            stroke="currentColor"
                            stroke-width="1.5"
                            stroke-linejoin="round"
                          />
                        </svg>
                      }
                    }
                  </span>
                  <div class="min-w-0">
                    <dt class="text-[11px] font-semibold text-text-muted">
                      {{ 'marketplace.details.facts.' + fact.key | translate }}
                    </dt>
                    <dd
                      class="m-0 truncate text-[13px] font-bold text-text"
                      [attr.title]="fact.value"
                    >
                      {{ fact.value }}
                    </dd>
                  </div>
                </div>
              }
            </dl>
          </div>
        </header>

        <div class="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-6 max-w1024:grid-cols-1">
          <div class="flex min-w-0 flex-col gap-5">
            <nav
              class="rounded-2xl border-[1.468px] border-border-button bg-surface p-1.5 shadow-[var(--shadow-app-card)]"
              [attr.aria-label]="'marketplace.details.sections' | translate"
            >
              <ul class="m-0 flex list-none gap-1 overflow-x-auto p-0">
                @for (section of sections(); track section) {
                  <li class="shrink-0">
                    <button
                      type="button"
                      [class]="sectionTabClass(section)"
                      [attr.aria-current]="activeSection() === section ? 'true' : null"
                      (click)="goTo(section)"
                    >
                      {{ sectionLabels[section] | translate }}
                    </button>
                  </li>
                }
              </ul>
            </nav>

            <section
              [id]="sectionId('overview')"
              [class]="sectionClass"
              aria-labelledby="details-overview"
            >
              <h2 id="details-overview" class="m-0 mb-3 text-[18px] font-bold text-text">
                {{ 'marketplace.details.overview' | translate }}
              </h2>
              <div
                class="relative mb-4 overflow-hidden rounded-xl border-s-4 p-4 ps-5"
                [style.border-color]="item.accent"
                [style.background]="tint()"
              >
                <p class="m-0 mb-1 text-[11px] font-bold tracking-wide text-text-muted uppercase">
                  {{ 'marketplace.details.problem' | translate }}
                </p>
                <p class="m-0 text-[16px] leading-snug font-bold text-text">
                  {{ item.problem | localize }}
                </p>
              </div>
              <p class="m-0 text-[14px] leading-[1.75] text-text">
                {{ item.description | localize }}
              </p>
            </section>

            @if (item.features.length > 0) {
              <section
                [id]="sectionId('features')"
                [class]="sectionClass"
                aria-labelledby="details-features"
              >
                <h2 id="details-features" class="m-0 mb-4 text-[18px] font-bold text-text">
                  {{ 'marketplace.details.features' | translate }}
                </h2>
                <ul class="m-0 grid list-none grid-cols-2 gap-3 p-0 max-w768:grid-cols-1">
                  @for (feature of item.features; track $index) {
                    <li
                      class="group/feature flex items-start gap-3 rounded-xl border-[1.468px] border-border-subtle p-3.5 transition-colors hover:border-primary/40 hover:bg-primary-light/30"
                    >
                      <span
                        class="grid size-8 shrink-0 place-items-center rounded-full bg-success-bg text-success transition-transform duration-200 group-hover/feature:scale-110 motion-reduce:transition-none"
                        aria-hidden="true"
                      >
                        <svg class="size-4" viewBox="0 0 16 16" fill="none">
                          <path
                            d="m3.5 8.5 3 3 6-7"
                            stroke="currentColor"
                            stroke-width="1.8"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                          />
                        </svg>
                      </span>
                      <span class="pt-1 text-[13px] leading-normal text-text">{{
                        feature | localize
                      }}</span>
                    </li>
                  }
                </ul>
              </section>
            }

            @if (item.steps.length > 0) {
              <section
                [id]="sectionId('steps')"
                [class]="sectionClass"
                aria-labelledby="details-steps"
              >
                <h2 id="details-steps" class="m-0 mb-5 text-[18px] font-bold text-text">
                  {{ 'marketplace.details.howItWorks' | translate }}
                </h2>
                <ol class="m-0 flex list-none gap-4 p-0 max-w768:flex-col max-w768:gap-0">
                  @for (step of item.steps; track $index; let last = $last) {
                    <li
                      class="relative flex min-w-0 flex-1 flex-col gap-3 max-w768:flex-row max-w768:pb-5"
                    >
                      @if (!last) {
                        <span
                          class="absolute start-[calc(2.25rem+0.5rem)] end-[-0.5rem] top-[1.125rem] h-0.5 bg-linear-to-r from-primary/40 to-border-subtle rtl:bg-linear-to-l max-w768:start-[1.125rem] max-w768:end-auto max-w768:top-10 max-w768:bottom-0 max-w768:h-auto max-w768:w-0.5 max-w768:bg-linear-to-b"
                          aria-hidden="true"
                        ></span>
                      }
                      <span
                        class="relative grid size-9 shrink-0 place-items-center rounded-full bg-primary text-[14px] font-bold text-on-primary ring-4 ring-primary/15"
                      >
                        {{ $index + 1 }}
                      </span>
                      <span class="text-[13px] leading-normal text-text max-w768:pt-2">{{
                        step | localize
                      }}</span>
                    </li>
                  }
                </ol>
              </section>
            }

            @if (item.permissions.length > 0) {
              <section
                [id]="sectionId('permissions')"
                [class]="sectionClass"
                aria-labelledby="details-permissions"
              >
                <h2 id="details-permissions" class="m-0 mb-1 text-[18px] font-bold text-text">
                  {{ 'marketplace.details.permissions' | translate }}
                </h2>
                <p class="m-0 mb-4 text-[13px] text-text-muted">
                  {{ 'marketplace.details.permissionsLead' | translate }}
                </p>
                <ul class="m-0 flex list-none flex-col gap-2 p-0">
                  @for (permission of item.permissions; track permission.key) {
                    <li
                      class="flex items-start gap-3 rounded-xl bg-surface-muted px-3.5 py-3 text-[13px]"
                    >
                      <span
                        class="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-info shadow-[var(--shadow-app-card)]"
                        aria-hidden="true"
                      >
                        <svg class="size-4" viewBox="0 0 16 16" fill="none">
                          <path
                            d="M8 1.75 13.25 4v3.75c0 3.1-2.2 5.6-5.25 6.5-3.05-.9-5.25-3.4-5.25-6.5V4L8 1.75Z"
                            stroke="currentColor"
                            stroke-width="1.4"
                            stroke-linejoin="round"
                          />
                          <path
                            d="m5.75 8 1.6 1.6 2.9-3.2"
                            stroke="currentColor"
                            stroke-width="1.4"
                            stroke-linecap="round"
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
              </section>
            }

            @if (item.faqs.length > 0) {
              <section [id]="sectionId('faq')" [class]="sectionClass" aria-labelledby="details-faq">
                <h2 id="details-faq" class="m-0 mb-2 text-[18px] font-bold text-text">
                  {{ 'marketplace.details.faq' | translate }}
                </h2>
                @for (faq of item.faqs; track $index) {
                  <details class="group/faq border-t border-border-subtle first-of-type:border-t-0">
                    <summary
                      class="flex cursor-pointer list-none items-center justify-between gap-3 py-3.5 text-[14px] font-semibold text-text hover:text-primary [&::-webkit-details-marker]:hidden"
                    >
                      {{ faq.question | localize }}
                      <span
                        class="grid size-7 shrink-0 place-items-center rounded-full bg-surface-muted text-text-muted transition-transform duration-200 group-open/faq:rotate-180 motion-reduce:transition-none"
                        aria-hidden="true"
                      >
                        <svg class="size-3.5" viewBox="0 0 16 16" fill="none">
                          <path
                            d="m4 6 4 4 4-4"
                            stroke="currentColor"
                            stroke-width="1.6"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                          />
                        </svg>
                      </span>
                    </summary>
                    <p
                      class="m-0 animate-mp-rise pb-4 text-[13px] leading-relaxed text-text-muted motion-reduce:animate-none"
                    >
                      {{ faq.answer | localize }}
                    </p>
                  </details>
                }
              </section>
            }
          </div>

          <aside
            class="flex flex-col gap-5 min-[1025px]:sticky min-[1025px]:top-[calc(var(--spacing-app-header)+0.5rem)] max-w1024:order-first"
          >
            <section
              class="animate-mp-rise overflow-hidden rounded-[20px] border-[1.468px] border-border-button bg-surface shadow-[var(--shadow-app-card)] [animation-delay:120ms] motion-reduce:animate-none"
              aria-labelledby="details-pricing"
            >
              <div class="h-1.5" [style.background]="banner()" aria-hidden="true"></div>
              <div class="flex flex-col gap-4 p-5">
                <div class="flex items-start justify-between gap-3">
                  <h2 id="details-pricing" class="m-0 text-[15px] font-bold text-text">
                    {{ 'marketplace.details.pricing' | translate }}
                  </h2>
                  @if (pill(); as status) {
                    <app-status-pill [pill]="status" />
                  }
                </div>
                <app-price-summary class="[&_bdi]:text-[24px] [&_bdi]:leading-8" [listing]="item" />

                <div
                  class="flex flex-col items-stretch gap-1.5"
                  data-ui="marketplace-primary-action"
                >
                  @switch (action()) {
                    @case ('askOwner') {
                      <p
                        class="m-0 flex items-start gap-2 rounded-xl bg-surface-muted px-3.5 py-3 text-[13px] text-text-muted"
                        role="note"
                      >
                        <svg
                          class="mt-0.5 size-4 shrink-0"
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
                        <span>{{ 'marketplace.action.askOwner' | translate }}</span>
                      </p>
                    }
                    @case ('unavailable') {
                      <p
                        class="m-0 rounded-xl bg-surface-muted px-3.5 py-3 text-[13px] text-text-muted"
                        role="note"
                      >
                        {{ 'marketplace.action.unavailable' | translate }}
                      </p>
                    }
                    @case ('manage') {
                      <a routerLink="/marketplace/installed" [class]="manageClass">
                        {{ 'marketplace.action.manage' | translate }}
                      </a>
                    }
                    @default {
                      <button
                        type="button"
                        [class]="ctaClass"
                        [disabled]="busy()"
                        [attr.aria-busy]="busy()"
                        (click)="act()"
                      >
                        {{
                          (busy() ? 'common.working' : 'marketplace.action.' + action()) | translate
                        }}
                        @if (!busy()) {
                          <svg
                            class="size-4 transition-transform group-hover/cta:translate-x-0.5 motion-reduce:transition-none rtl:-scale-x-100 rtl:group-hover/cta:-translate-x-0.5"
                            viewBox="0 0 16 16"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              d="M3.5 8h9M9 4.5 12.5 8 9 11.5"
                              stroke="currentColor"
                              stroke-width="1.6"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            />
                          </svg>
                        }
                      </button>
                    }
                  }
                </div>

                <ul class="m-0 flex list-none flex-col gap-2 p-0 text-[12px] text-text-muted">
                  @for (key of assurances(); track key) {
                    <li class="flex items-start gap-2">
                      <svg
                        class="mt-px size-4 shrink-0 text-success"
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
                      {{ key | translate }}
                    </li>
                  }
                </ul>

                @if (item.plans.length > 0) {
                  <div class="border-t border-border-subtle pt-4">
                    <p class="m-0 mb-2.5 text-[12px] font-bold text-text-muted">
                      {{ 'marketplace.details.plans' | translate }}
                    </p>
                    <ul class="m-0 flex list-none flex-col gap-2 p-0">
                      @for (plan of item.plans; track plan.id) {
                        <li [class]="planClass(plan)">
                          <span class="flex items-center justify-between gap-2">
                            <span class="text-[13px] font-bold text-text">{{
                              plan.name | localize
                            }}</span>
                            @if (plan.recommended) {
                              <span
                                class="rounded-full bg-info-bg px-2 text-[10px] leading-[18px] font-semibold text-info-text"
                              >
                                {{ 'marketplace.subscribe.recommended' | translate }}
                              </span>
                            }
                          </span>
                          <span class="mt-0.5 block text-[12px] text-text">{{
                            monthly(plan)
                          }}</span>
                          @if (plan.annualPrice !== null) {
                            <span class="block text-[11px] text-text-muted">{{
                              annual(plan)
                            }}</span>
                          }
                        </li>
                      }
                    </ul>
                  </div>
                }
                @if (item.priceNote) {
                  <p class="m-0 text-[12px] text-text-muted">{{ item.priceNote | localize }}</p>
                }
              </div>
            </section>

            <section
              class="animate-mp-rise rounded-[20px] border-[1.468px] border-border-button bg-surface p-5 [animation-delay:200ms] motion-reduce:animate-none"
              aria-labelledby="details-provider"
            >
              <h2 id="details-provider" class="m-0 mb-3 text-[15px] font-bold text-text">
                {{ 'marketplace.details.provider' | translate }}
              </h2>
              <div class="flex items-center gap-3">
                <span
                  class="grid size-11 shrink-0 place-items-center rounded-full text-[15px] font-extrabold text-white"
                  [style.background]="banner()"
                  aria-hidden="true"
                >
                  {{ providerInitial() }}
                </span>
                <div class="min-w-0">
                  <p class="m-0 truncate text-[14px] font-bold text-text">
                    {{ item.provider.name | localize }}
                  </p>
                  <p class="m-0 inline-flex items-center gap-1 text-[12px] text-info">
                    @if (item.provider.verified) {
                      <svg
                        class="size-3.5"
                        viewBox="0 0 16 16"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          d="M8 1.5 9.6 3l2.2-.2.6 2.1 1.9 1.1-.8 2 .8 2-1.9 1.1-.6 2.1-2.2-.2L8 14.5 6.4 13l-2.2.2-.6-2.1-1.9-1.1.8-2-.8-2 1.9-1.1.6-2.1 2.2.2L8 1.5Z"
                        />
                      </svg>
                    }
                    {{
                      (item.provider.isBrooch
                        ? 'marketplace.badge.brooch'
                        : item.provider.verified
                          ? 'marketplace.badge.verified'
                          : 'marketplace.badge.partner'
                      ) | translate
                    }}
                  </p>
                </div>
              </div>
              <p class="m-0 mt-3 text-[13px] leading-normal text-text-muted">
                {{ item.provider.support | localize }}
              </p>
              <dl
                class="m-0 mt-4 flex flex-col gap-3 border-t border-border-subtle pt-4 text-[13px]"
              >
                <div>
                  <dt class="text-[12px] font-semibold text-text-muted">
                    {{ 'marketplace.details.integration' | translate }}
                  </dt>
                  <dd class="m-0 mt-0.5 text-text">
                    {{ 'marketplace.level.' + item.integrationLevel | translate }}
                  </dd>
                </div>
                <div>
                  <dt class="text-[12px] font-semibold text-text-muted">
                    {{ 'marketplace.worksWith' | translate }}
                  </dt>
                  <dd class="m-0 mt-1 flex flex-wrap gap-1" dir="ltr">
                    @for (product of item.worksWith; track product) {
                      <span
                        class="rounded-md bg-surface-muted px-1.5 py-0.5 text-[11px] font-bold text-text-muted"
                      >
                        RE {{ product.toUpperCase() }}
                      </span>
                    }
                  </dd>
                </div>
                @if (item.requirements.length > 0) {
                  <div>
                    <dt class="text-[12px] font-semibold text-text-muted">
                      {{ 'marketplace.details.requirements' | translate }}
                    </dt>
                    <dd class="m-0 mt-1">
                      <ul class="m-0 flex list-none flex-col gap-1 p-0 text-text">
                        @for (requirement of item.requirements; track $index) {
                          <li class="flex items-start gap-2">
                            <span
                              class="mt-2 size-1.5 shrink-0 rounded-full bg-text-muted"
                              aria-hidden="true"
                            ></span>
                            {{ requirement | localize }}
                          </li>
                        }
                      </ul>
                    </dd>
                  </div>
                }
              </dl>
            </section>
          </aside>
        </div>

        @if (related().length > 0) {
          <section aria-labelledby="details-related" class="flex flex-col gap-3">
            <h2 id="details-related" class="m-0 text-[18px] font-bold text-text">
              {{ 'marketplace.details.related' | translate }}
            </h2>
            <div
              class="grid grid-cols-3 gap-5 max-w1024:grid-cols-2 max-[640px]:grid-cols-1"
              role="list"
            >
              @for (other of related(); track other.id) {
                <app-listing-card
                  [listing]="other"
                  [installation]="store.installationFor(other.id)"
                  [featured]="other.featured"
                />
              }
            </div>
          </section>
        }

        @switch (dialog()) {
          @case ('subscribe') {
            <app-subscribe-dialog
              [listing]="item"
              (closed)="dialog.set(null)"
              (completed)="afterSubscribe($event.connect)"
            />
          }
          @case ('pending') {
            <app-subscribe-dialog
              [listing]="item"
              [pendingInstallation]="installation()"
              (closed)="dialog.set(null)"
              (completed)="afterSubscribe($event.connect)"
            />
          }
          @case ('connect') {
            <app-connect-dialog
              [listing]="item"
              (closed)="dialog.set(null)"
              (done)="afterConnect($event)"
            />
          }
          @case ('quote') {
            <app-quote-dialog [listing]="item" (closed)="dialog.set(null)" (sent)="afterQuote()" />
          }
        }
      } @else {
        <h1 class="visually-hidden" id="main-content-header" tabindex="-1">
          {{ 'marketplace.details.notFoundTitle' | translate }}
        </h1>
        <app-empty-state
          [title]="'marketplace.details.notFoundTitle' | translate"
          [detail]="'marketplace.details.notFoundBody' | translate"
          [actionLabel]="'marketplace.details.back' | translate"
          (action)="backToMarketplace()"
        />
      }
    </div>
  `,
})
export class ListingDetailsPage {
  protected readonly store = inject(MarketplaceStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly toast = inject(ToastService);

  protected readonly manageClass = SECONDARY_BUTTON.replace('h-9', 'h-11 justify-center');
  protected readonly ctaClass = `${PRIMARY_BUTTON} group/cta h-11 w-full text-[14px] shadow-[0_10px_24px_-12px_rgba(37,99,235,0.7)] transition-[box-shadow,translate] hover:-translate-y-px hover:shadow-[0_14px_28px_-12px_rgba(37,99,235,0.8)] motion-reduce:hover:translate-y-0`;
  protected readonly sectionClass =
    'scroll-mt-[calc(var(--spacing-app-header)+1rem)] rounded-[20px] border-[1.468px] border-border-button bg-surface p-6 max-w768:p-4';
  protected readonly glassBadge =
    'inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] leading-4 font-bold whitespace-nowrap text-white backdrop-blur-sm';
  protected readonly sectionLabels = SECTION_LABELS;

  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  private readonly slug = computed(() => this.params().get('slug') ?? '');

  protected readonly listing = computed(() => this.store.listingBySlug(this.slug()));
  protected readonly installation = computed(() => {
    const listing = this.listing();
    return listing ? this.store.installationFor(listing.id) : null;
  });
  protected readonly pill = computed(() => {
    const installation = this.installation();
    return installation ? installationPill(installation) : null;
  });
  protected readonly action = computed(() => {
    const listing = this.listing();
    return listing
      ? primaryAction(listing, this.installation(), this.store.isOwner())
      : 'unavailable';
  });

  protected readonly banner = computed(() => {
    const accent = this.listing()?.accent ?? '#14325c';
    return `linear-gradient(135deg, ${accent} 0%, #14325c 135%)`;
  });
  /** A whisper of the listing's colour behind the "problem it solves" callout. */
  protected readonly tint = computed(
    () => `color-mix(in srgb, ${this.listing()?.accent ?? '#14325c'} 8%, transparent)`,
  );
  protected readonly providerInitial = computed(() => {
    const listing = this.listing();
    if (!listing) {
      return '';
    }
    const name =
      this.language.current() === 'ar' ? listing.provider.name.ar : listing.provider.name.en;
    return name.trim().charAt(0).toUpperCase();
  });

  /** The four facts a buyer scans first: price, trial, how it connects, which apps. */
  protected readonly facts = computed(() => {
    const listing = this.listing();
    if (!listing) {
      return [];
    }
    const t = (key: string, params?: Record<string, unknown>) =>
      this.translate.instant(key, params) as string;
    const trialDays = Math.max(0, ...listing.plans.map((plan) => plan.trialDays ?? 0));
    const price =
      listing.priceModel === 'free'
        ? t('marketplace.price.free')
        : listing.priceModel === 'quote'
          ? t('marketplace.price.quote')
          : listing.fromMonthlyPrice === null
            ? '—'
            : `${t('marketplace.price.fromShort')} ${this.money(listing.fromMonthlyPrice)}`;
    return [
      { key: 'price', value: price },
      {
        key: 'trial',
        value: trialDays
          ? t('marketplace.details.facts.trialDays', { days: trialDays })
          : t('marketplace.details.facts.noTrial'),
      },
      { key: 'setup', value: t(`marketplace.details.facts.setup_${listing.integrationLevel}`) },
      {
        key: 'apps',
        value: t('marketplace.details.facts.appsCount', { count: listing.worksWith.length }),
      },
    ];
  });

  /** Reassurances under the button, matched to what the action commits the owner to. */
  protected readonly assurances = computed(() => {
    const listing = this.listing();
    if (!listing) {
      return [];
    }
    if (listing.type === 'service') {
      return ['marketplace.details.assure.quote', 'marketplace.details.assure.vetted'];
    }
    if (listing.priceModel === 'free') {
      return ['marketplace.details.assure.disconnect', 'marketplace.details.assure.noCard'];
    }
    return [
      'marketplace.details.assure.cancel',
      'marketplace.details.assure.vat',
      'marketplace.details.assure.secure',
    ];
  });

  protected readonly sections = computed<SectionId[]>(() => {
    const listing = this.listing();
    if (!listing) {
      return [];
    }
    const all: [SectionId, boolean][] = [
      ['overview', true],
      ['features', listing.features.length > 0],
      ['steps', listing.steps.length > 0],
      ['permissions', listing.permissions.length > 0],
      ['faq', listing.faqs.length > 0],
    ];
    return all.filter(([, shown]) => shown).map(([id]) => id);
  });
  protected readonly activeSection = signal<SectionId>('overview');

  protected readonly related = computed(() => {
    const listing = this.listing();
    if (!listing) {
      return [];
    }
    return listing.relatedSlugs
      .map((slug) => this.store.listingBySlug(slug))
      .filter((other): other is Listing => other !== null && other.status === 'published')
      .slice(0, 3);
  });

  protected readonly showSkeleton = skeletonState(
    () => this.store.listingsLoading() && this.store.listings().length === 0,
  );

  protected readonly dialog = signal<DialogKind | null>(null);
  protected readonly busy = signal(false);

  private scrollFrame = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.scrollFrame));
  }

  protected sectionId(section: SectionId): string {
    return `details-section-${section}`;
  }

  protected sectionTabClass(section: SectionId): string {
    const base =
      'h-9 cursor-pointer rounded-xl border-0 px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors duration-200';
    return this.activeSection() === section
      ? `${base} bg-primary-light text-info`
      : `${base} bg-transparent text-text-muted hover:bg-surface-muted hover:text-text`;
  }

  protected planClass(plan: PricingPlan): string {
    const base = 'rounded-xl border-[1.468px] px-3 py-2.5';
    return plan.recommended
      ? `${base} border-primary/40 bg-primary-light/30`
      : `${base} border-border-subtle`;
  }

  protected goTo(section: SectionId): void {
    this.activeSection.set(section);
    const target = document.getElementById(this.sectionId(section));
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  /** Scroll spy: the last section whose top has passed under the app header is current. */
  protected onScroll(): void {
    cancelAnimationFrame(this.scrollFrame);
    this.scrollFrame = requestAnimationFrame(() => {
      let current: SectionId | null = null;
      for (const section of this.sections()) {
        const top = document.getElementById(this.sectionId(section))?.getBoundingClientRect().top;
        if (top !== undefined && top - SPY_OFFSET_PX <= 0) {
          current = section;
        }
      }
      this.activeSection.set(current ?? this.sections()[0] ?? 'overview');
    });
  }

  protected monthly(plan: PricingPlan): string {
    return plan.monthlyPrice === null ? '' : this.perPeriod('perMonth', plan.monthlyPrice);
  }

  protected annual(plan: PricingPlan): string {
    return plan.annualPrice === null ? '' : this.perPeriod('perYear', plan.annualPrice);
  }

  protected act(): void {
    switch (this.action()) {
      case 'subscribe':
      case 'startTrial':
        this.dialog.set('subscribe');
        break;
      case 'connect':
      case 'reconnect':
        this.dialog.set('connect');
        break;
      case 'requestQuote':
        this.dialog.set('quote');
        break;
      case 'checkPayment':
        this.dialog.set('pending');
        break;
      case 'resume':
        void this.resume();
        break;
    }
  }

  protected afterSubscribe(connect: boolean): void {
    this.dialog.set(connect ? 'connect' : null);
  }

  protected afterConnect(state: ConnectionState | null): void {
    this.dialog.set(null);
    if (state === 'connected') {
      this.toast.show({
        tone: 'success',
        titleKey: 'marketplace.toast.connectedTitle',
        messageKey: 'marketplace.toast.connectedBody',
      });
    }
  }

  protected afterQuote(): void {
    this.dialog.set(null);
    this.toast.show({
      tone: 'success',
      titleKey: 'marketplace.toast.quoteTitle',
      messageKey: 'marketplace.toast.quoteBody',
    });
  }

  protected backToMarketplace(): void {
    void this.router.navigate(['/marketplace']);
  }

  private async resume(): Promise<void> {
    const installation = this.installation();
    if (!installation || this.busy()) {
      return;
    }
    this.busy.set(true);
    try {
      await this.store.resume(installation.id);
      this.toast.show({
        tone: 'success',
        titleKey: 'marketplace.toast.resumedTitle',
        messageKey: 'marketplace.toast.resumedBody',
      });
    } catch (error: unknown) {
      if (!isHandledApiError(error)) {
        throw error;
      }
    } finally {
      this.busy.set(false);
    }
  }

  private money(amount: number): string {
    const listing = this.listing();
    return listing ? compactMoney(amount, listing.currency, this.language.current()) : '';
  }

  private perPeriod(key: 'perMonth' | 'perYear', amount: number): string {
    return this.translate.instant(`marketplace.subscribe.${key}`, { price: this.money(amount) });
  }
}
