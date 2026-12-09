import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { isHandledApiError } from '../../../../core/error/error.model';
import { LanguageService } from '../../../../core/i18n/language.service';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { skeletonState } from '../../../../shared/ui/skeleton/skeleton-state';
import { ToastService } from '../../../../shared/ui/toast/toast.service';
import { formatMoney } from '../../../../shared/utils/format-money';
import { ConnectionState, Listing, PricingPlan } from '../../models/marketplace.model';
import { installationPill, primaryAction } from '../../models/marketplace-state';
import { MarketplaceStore } from '../../services/marketplace.store';
import { ConnectDialog } from '../../ui/connect-dialog';
import { DemoBanner } from '../../ui/demo-banner';
import { ListingCard } from '../../ui/listing-card';
import { ListingMark } from '../../ui/listing-mark';
import { LocalizePipe } from '../../ui/localize.pipe';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '../../ui/marketplace-dialog';
import { ProviderLine } from '../../ui/provider-line';
import { QuoteDialog } from '../../ui/quote-dialog';
import { StatusPillView } from '../../ui/status-pill';
import { SubscribeDialog } from '../../ui/subscribe-dialog';
import { ListingDetailsSkeleton } from './listing-details.skeleton';

type DialogKind = 'subscribe' | 'connect' | 'quote' | 'pending';

/** `/marketplace/:slug` — everything needed to decide, and the one action that fits. */
@Component({
  selector: 'app-listing-details-page',
  imports: [
    TranslatePipe,
    RouterLink,
    EmptyState,
    DemoBanner,
    ListingCard,
    ListingMark,
    LocalizePipe,
    ProviderLine,
    StatusPillView,
    SubscribeDialog,
    ConnectDialog,
    QuoteDialog,
    ListingDetailsSkeleton,
  ],
  template: `
    <div class="flex flex-col gap-5">
      <a
        routerLink="/marketplace"
        class="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-text-muted no-underline hover:text-text"
      >
        <svg class="size-4 rtl:rotate-180" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M10 3 5 8l5 5"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        {{ 'marketplace.details.back' | translate }}
      </a>

      @if (store.isDemo) {
        <app-demo-banner />
      }

      @if (showSkeleton()) {
        <app-listing-details-skeleton [label]="'marketplace.loading' | translate" />
      } @else if (listing(); as item) {
        <header
          class="flex flex-wrap items-start gap-4 rounded-2xl border-[1.468px] border-border-button bg-surface p-5"
        >
          <app-listing-mark [listing]="item" [large]="true" />
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2.5">
              <h1
                class="m-0 text-[22px] leading-[1.25] font-extrabold text-text"
                id="main-content-header"
                tabindex="-1"
              >
                {{ item.name | localize }}
              </h1>
              @if (pill(); as status) {
                <app-status-pill [pill]="status" />
              }
            </div>
            <app-provider-line class="mt-1.5" [listing]="item" />
            <p class="mt-2 mb-0 max-w-2xl text-[14px] leading-normal text-text-muted">
              {{ item.tagline | localize }}
            </p>
            <p
              class="mt-2 mb-0 flex flex-wrap items-center gap-1 text-[12px] text-text-muted"
              dir="auto"
            >
              {{ 'marketplace.worksWith' | translate }}:
              @for (product of item.worksWith; track product) {
                <span
                  class="rounded-md bg-surface-muted px-1.5 py-0.5 text-[11px] font-bold"
                  dir="ltr"
                >
                  RE {{ product.toUpperCase() }}
                </span>
              }
            </p>
          </div>
          <div
            class="flex flex-col items-stretch gap-1.5 max-w768:w-full"
            data-ui="marketplace-primary-action"
          >
            @switch (action()) {
              @case ('askOwner') {
                <p
                  class="m-0 max-w-[28ch] rounded-lg bg-surface-muted px-3 py-2 text-[13px] text-text-muted"
                  role="note"
                >
                  {{ 'marketplace.action.askOwner' | translate }}
                </p>
              }
              @case ('unavailable') {
                <p
                  class="m-0 max-w-[28ch] rounded-lg bg-surface-muted px-3 py-2 text-[13px] text-text-muted"
                  role="note"
                >
                  {{ 'marketplace.action.unavailable' | translate }}
                </p>
              }
              @case ('manage') {
                <a routerLink="/marketplace/installed" [class]="secondaryButton">
                  {{ 'marketplace.action.manage' | translate }}
                </a>
              }
              @default {
                <button
                  type="button"
                  [class]="primaryButton"
                  [disabled]="busy()"
                  [attr.aria-busy]="busy()"
                  (click)="act()"
                >
                  {{ (busy() ? 'common.working' : 'marketplace.action.' + action()) | translate }}
                </button>
              }
            }
          </div>
        </header>

        <div class="grid grid-cols-[minmax(0,1fr)_320px] gap-5 max-w1024:grid-cols-1">
          <div class="flex min-w-0 flex-col gap-5">
            <div
              class="flex min-h-[160px] flex-col justify-end gap-2 rounded-2xl p-6 text-white"
              [style.background]="'linear-gradient(135deg, ' + item.accent + ', #14325c)'"
              aria-hidden="true"
            >
              <span class="text-[12px] font-bold tracking-wide uppercase opacity-80">
                {{ 'marketplace.category.' + item.category | translate }}
              </span>
              <span class="max-w-[40ch] text-[18px] leading-snug font-bold">{{
                item.problem | localize
              }}</span>
            </div>

            <section
              class="rounded-2xl border-[1.468px] border-border-button bg-surface p-5"
              aria-labelledby="details-overview"
            >
              <h2 id="details-overview" class="m-0 mb-2 text-[16px] font-bold text-text">
                {{ 'marketplace.details.overview' | translate }}
              </h2>
              <p class="m-0 text-[14px] leading-relaxed text-text">
                {{ item.description | localize }}
              </p>

              @if (item.features.length > 0) {
                <h3 class="m-0 mt-5 mb-2 text-[14px] font-bold text-text">
                  {{ 'marketplace.details.features' | translate }}
                </h3>
                <ul class="m-0 grid list-none grid-cols-2 gap-2 p-0 max-w768:grid-cols-1">
                  @for (feature of item.features; track $index) {
                    <li class="flex items-start gap-2 text-[13px] text-text">
                      <svg
                        class="mt-0.5 size-4 shrink-0 text-success"
                        viewBox="0 0 16 16"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="m3.5 8.5 3 3 6-7"
                          stroke="currentColor"
                          stroke-width="1.6"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        />
                      </svg>
                      {{ feature | localize }}
                    </li>
                  }
                </ul>
              }

              @if (item.steps.length > 0) {
                <h3 class="m-0 mt-5 mb-2 text-[14px] font-bold text-text">
                  {{ 'marketplace.details.howItWorks' | translate }}
                </h3>
                <ol class="m-0 flex list-none flex-col gap-2 p-0">
                  @for (step of item.steps; track $index) {
                    <li class="flex items-center gap-3 text-[13px] text-text">
                      <span
                        class="grid size-6 shrink-0 place-items-center rounded-full bg-primary-light text-[12px] font-bold text-info"
                      >
                        {{ $index + 1 }}
                      </span>
                      {{ step | localize }}
                    </li>
                  }
                </ol>
              }
            </section>

            @if (item.permissions.length > 0) {
              <section
                class="rounded-2xl border-[1.468px] border-border-button bg-surface p-5"
                aria-labelledby="details-permissions"
              >
                <h2 id="details-permissions" class="m-0 mb-1 text-[16px] font-bold text-text">
                  {{ 'marketplace.details.permissions' | translate }}
                </h2>
                <p class="m-0 mb-3 text-[13px] text-text-muted">
                  {{ 'marketplace.details.permissionsLead' | translate }}
                </p>
                <ul class="m-0 flex list-none flex-col gap-2 p-0">
                  @for (permission of item.permissions; track permission.key) {
                    <li class="rounded-lg bg-surface-muted px-3 py-2 text-[13px]">
                      <span class="block font-semibold text-text">{{
                        permission.label | localize
                      }}</span>
                      <span class="block text-text-muted">{{ permission.purpose | localize }}</span>
                    </li>
                  }
                </ul>
              </section>
            }

            @if (item.faqs.length > 0) {
              <section
                class="rounded-2xl border-[1.468px] border-border-button bg-surface p-5"
                aria-labelledby="details-faq"
              >
                <h2 id="details-faq" class="m-0 mb-2 text-[16px] font-bold text-text">
                  {{ 'marketplace.details.faq' | translate }}
                </h2>
                @for (faq of item.faqs; track $index) {
                  <details class="border-t border-border-subtle py-2.5 first-of-type:border-t-0">
                    <summary class="cursor-pointer text-[14px] font-semibold text-text">
                      {{ faq.question | localize }}
                    </summary>
                    <p class="m-0 mt-2 text-[13px] leading-normal text-text-muted">
                      {{ faq.answer | localize }}
                    </p>
                  </details>
                }
              </section>
            }
          </div>

          <aside class="flex flex-col gap-5">
            <section
              class="rounded-2xl border-[1.468px] border-border-button bg-surface p-5"
              aria-labelledby="details-pricing"
            >
              <h2 id="details-pricing" class="m-0 mb-3 text-[16px] font-bold text-text">
                {{ 'marketplace.details.pricing' | translate }}
              </h2>
              @if (item.plans.length > 0) {
                <ul class="m-0 flex list-none flex-col gap-3 p-0">
                  @for (plan of item.plans; track plan.id) {
                    <li class="rounded-xl border-[1.468px] border-border-subtle p-3">
                      <span class="flex items-center justify-between gap-2">
                        <span class="text-[14px] font-bold text-text">{{
                          plan.name | localize
                        }}</span>
                        @if (plan.recommended) {
                          <span
                            class="rounded-full bg-info-bg px-2 text-[11px] font-semibold text-info-text"
                          >
                            {{ 'marketplace.subscribe.recommended' | translate }}
                          </span>
                        }
                      </span>
                      <span class="mt-1 block text-[13px] text-text">{{ monthly(plan) }}</span>
                      @if (plan.annualPrice !== null) {
                        <span class="block text-[12px] text-text-muted">{{ annual(plan) }}</span>
                      }
                      @if (plan.trialDays) {
                        <span class="block text-[12px] font-semibold text-info">
                          {{ 'marketplace.price.trial' | translate: { days: plan.trialDays } }}
                        </span>
                      }
                    </li>
                  }
                </ul>
                <p class="m-0 mt-3 text-[12px] text-text-muted">
                  {{ 'marketplace.subscribe.vat' | translate }}
                </p>
              } @else {
                <p class="m-0 text-[14px] font-bold text-text">
                  {{
                    (item.priceModel === 'quote'
                      ? 'marketplace.price.quote'
                      : 'marketplace.price.free'
                    ) | translate
                  }}
                </p>
              }
              @if (item.priceNote) {
                <p class="m-0 mt-2 text-[12px] text-text-muted">{{ item.priceNote | localize }}</p>
              }
            </section>

            <section
              class="rounded-2xl border-[1.468px] border-border-button bg-surface p-5"
              aria-labelledby="details-provider"
            >
              <h2 id="details-provider" class="m-0 mb-2 text-[16px] font-bold text-text">
                {{ 'marketplace.details.provider' | translate }}
              </h2>
              <p class="m-0 text-[14px] font-semibold text-text">
                {{ item.provider.name | localize }}
              </p>
              <p class="m-0 mt-1 text-[12px] text-text-muted">
                {{
                  (item.provider.isBrooch
                    ? 'marketplace.badge.brooch'
                    : item.provider.verified
                      ? 'marketplace.badge.verified'
                      : 'marketplace.badge.partner'
                  ) | translate
                }}
              </p>
              <p class="m-0 mt-2 text-[13px] text-text-muted">
                {{ item.provider.support | localize }}
              </p>
              <dl class="m-0 mt-3 text-[13px]">
                <dt class="text-[12px] font-semibold text-text-muted">
                  {{ 'marketplace.details.integration' | translate }}
                </dt>
                <dd class="m-0 mt-0.5 text-text">
                  {{ 'marketplace.level.' + item.integrationLevel | translate }}
                </dd>
              </dl>
              @if (item.requirements.length > 0) {
                <p class="m-0 mt-3 mb-1 text-[12px] font-semibold text-text-muted">
                  {{ 'marketplace.details.requirements' | translate }}
                </p>
                <ul class="m-0 ps-5 text-[13px] text-text">
                  @for (requirement of item.requirements; track $index) {
                    <li>{{ requirement | localize }}</li>
                  }
                </ul>
              }
            </section>
          </aside>
        </div>

        @if (related().length > 0) {
          <section aria-labelledby="details-related">
            <h2 id="details-related" class="m-0 mb-3 text-[16px] font-bold text-text">
              {{ 'marketplace.details.related' | translate }}
            </h2>
            <div
              class="grid grid-cols-3 gap-4 max-w1024:grid-cols-2 max-[640px]:grid-cols-1"
              role="list"
            >
              @for (other of related(); track other.id) {
                <app-listing-card
                  [listing]="other"
                  [installation]="store.installationFor(other.id)"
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

  protected readonly primaryButton = PRIMARY_BUTTON;
  protected readonly secondaryButton = SECONDARY_BUTTON;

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

  private perPeriod(key: 'perMonth' | 'perYear', amount: number): string {
    const listing = this.listing();
    const price = listing ? formatMoney(amount, listing.currency, this.language.current()) : '';
    return this.translate.instant(`marketplace.subscribe.${key}`, { price });
  }
}
