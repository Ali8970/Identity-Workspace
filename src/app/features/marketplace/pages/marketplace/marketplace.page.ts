import { Component, DestroyRef, computed, inject, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/i18n/language.service';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { PageHeader } from '../../../../shared/ui/page-header/page-header';
import { skeletonState } from '../../../../shared/ui/skeleton/skeleton-state';
import {
  LISTING_TYPES,
  ListingCategory,
  ListingQuery,
  ListingType,
  PRICE_MODELS,
  PRODUCT_KEYS,
  PriceModel,
  ProductKey,
  SortKey,
} from '../../models/marketplace.model';
import {
  categoriesIn,
  filterListings,
  hasActiveFilters,
  paramsFromQuery,
  queryFromParams,
  sortListings,
  toggle,
} from '../../models/marketplace-state';
import { MarketplaceStore } from '../../services/marketplace.store';
import { DemoBanner } from '../../ui/demo-banner';
import { ListingCard } from '../../ui/listing-card';
import { MarketplaceSkeleton } from './marketplace.skeleton';

const SEARCH_DEBOUNCE_MS = 250;

function paramsOf(map: ParamMap): Record<string, string | null> {
  return Object.fromEntries(map.keys.map((key) => [key, map.get(key)]));
}

/** `/marketplace` — discover Brooch add-ons, partner integrations and services. */
@Component({
  selector: 'app-marketplace-page',
  imports: [
    TranslatePipe,
    RouterLink,
    PageHeader,
    EmptyState,
    DemoBanner,
    ListingCard,
    MarketplaceSkeleton,
  ],
  template: `
    <div class="flex flex-col gap-6">
      <app-page-header
        [title]="'marketplace.title' | translate"
        [description]="'marketplace.subtitle' | translate"
      >
        <a
          routerLink="/marketplace/installed"
          class="inline-flex h-9 items-center gap-1.5 rounded-lg border-[1.468px] border-border-button bg-surface px-3.5 text-[13px] font-semibold text-text no-underline hover:bg-surface-muted"
        >
          {{ 'marketplace.installed.link' | translate: { count: installedCount() } }}
        </a>
      </app-page-header>

      @if (store.isDemo) {
        <app-demo-banner />
      }

      <div class="flex flex-wrap items-center gap-3">
        <label class="relative min-w-[240px] flex-1" for="marketplace-search">
          <span class="visually-hidden">{{ 'marketplace.search.label' | translate }}</span>
          <svg
            class="pointer-events-none absolute top-1/2 start-3 size-4 -translate-y-1/2 text-text-muted"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="7" cy="7" r="4.75" stroke="currentColor" stroke-width="1.5" />
            <path
              d="m10.5 10.5 3 3"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            />
          </svg>
          <input
            id="marketplace-search"
            class="field-control w-full ps-9"
            type="search"
            autocomplete="off"
            maxlength="100"
            [placeholder]="'marketplace.search.placeholder' | translate"
            [value]="searchDraft()"
            (input)="onSearch($any($event.target).value)"
          />
        </label>
        <label class="flex items-center gap-2 text-[13px] text-text-muted" for="marketplace-sort">
          {{ 'marketplace.sort.label' | translate }}
          <select
            id="marketplace-sort"
            class="field-control w-auto"
            [value]="query().sort"
            (change)="setQuery({ sort: $any($event.target).value })"
          >
            @for (key of sortKeys; track key) {
              <option [value]="key">{{ 'marketplace.sort.' + key | translate }}</option>
            }
          </select>
        </label>
      </div>

      @if (showSkeleton()) {
        <app-marketplace-skeleton [label]="'marketplace.loading' | translate" />
      } @else if (store.listingsFailed()) {
        <app-empty-state
          [title]="'marketplace.empty.failedTitle' | translate"
          [actionLabel]="'common.retry' | translate"
          (action)="store.reloadListings()"
        />
      } @else {
        @if (featured().length > 0) {
          <section aria-labelledby="marketplace-featured-heading">
            <h2 id="marketplace-featured-heading" class="m-0 mb-3 text-[16px] font-bold text-text">
              {{ 'marketplace.featured' | translate }}
            </h2>
            <div
              class="grid grid-cols-3 gap-4 max-w1024:grid-cols-2 max-w768:flex max-w768:snap-x max-w768:overflow-x-auto max-w768:pb-2"
              role="list"
            >
              @for (listing of featured(); track listing.id) {
                <app-listing-card
                  class="max-w768:w-[85%] max-w768:shrink-0 max-w768:snap-start"
                  [listing]="listing"
                  [installation]="store.installationFor(listing.id)"
                  [featured]="true"
                />
              }
            </div>
          </section>
        }

        <section class="flex flex-col gap-4" aria-labelledby="marketplace-all-heading">
          <h2 id="marketplace-all-heading" class="visually-hidden">
            {{ 'marketplace.all' | translate }}
          </h2>

          <div
            class="inline-flex w-fit max-w-full overflow-x-auto rounded-lg border-[1.468px] border-border-button bg-surface p-1"
            role="group"
            [attr.aria-label]="'marketplace.filters.type' | translate"
          >
            <button
              type="button"
              [class]="segmentClass(query().type === null)"
              [attr.aria-pressed]="query().type === null"
              (click)="setQuery({ type: null })"
            >
              {{ 'marketplace.type.all' | translate }}
            </button>
            @for (type of types; track type) {
              <button
                type="button"
                [class]="segmentClass(query().type === type)"
                [attr.aria-pressed]="query().type === type"
                [attr.data-type]="type"
                (click)="setQuery({ type })"
              >
                {{ 'marketplace.type.' + type | translate }}
              </button>
            }
          </div>

          <div
            class="flex flex-col gap-2.5"
            role="group"
            [attr.aria-label]="'marketplace.filters.label' | translate"
          >
            <div class="flex items-center gap-2 overflow-x-auto pb-1">
              <span class="shrink-0 text-[12px] font-semibold text-text-muted">
                {{ 'marketplace.filters.category' | translate }}
              </span>
              @for (category of categories(); track category) {
                <button
                  type="button"
                  [class]="chipClass(query().categories.includes(category))"
                  [attr.aria-pressed]="query().categories.includes(category)"
                  [attr.data-category]="category"
                  (click)="toggleCategory(category)"
                >
                  {{ 'marketplace.category.' + category | translate }}
                </button>
              }
            </div>
            <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
              <div class="flex items-center gap-2 overflow-x-auto pb-1">
                <span class="shrink-0 text-[12px] font-semibold text-text-muted">
                  {{ 'marketplace.filters.price' | translate }}
                </span>
                @for (price of prices; track price) {
                  <button
                    type="button"
                    [class]="chipClass(query().prices.includes(price))"
                    [attr.aria-pressed]="query().prices.includes(price)"
                    (click)="togglePrice(price)"
                  >
                    {{ 'marketplace.priceFilter.' + price | translate }}
                  </button>
                }
              </div>
              <div class="flex items-center gap-2 overflow-x-auto pb-1">
                <span class="shrink-0 text-[12px] font-semibold text-text-muted">
                  {{ 'marketplace.filters.worksWith' | translate }}
                </span>
                @for (product of products; track product) {
                  <button
                    type="button"
                    dir="ltr"
                    [class]="chipClass(query().worksWith.includes(product))"
                    [attr.aria-pressed]="query().worksWith.includes(product)"
                    (click)="toggleProduct(product)"
                  >
                    RE {{ product.toUpperCase() }}
                  </button>
                }
              </div>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="m-0 text-[13px] text-text-muted" role="status" aria-live="polite">
              {{ 'marketplace.results' | translate: { count: results().length } }}
            </p>
            @if (filtered()) {
              <button
                type="button"
                class="cursor-pointer border-0 bg-transparent p-0 text-[13px] font-semibold text-primary underline-offset-2 hover:underline"
                (click)="clearFilters()"
              >
                {{ 'marketplace.filters.clear' | translate }}
              </button>
            }
          </div>

          @if (results().length === 0) {
            @if (store.listings().length === 0) {
              <app-empty-state
                [title]="'marketplace.empty.noneTitle' | translate"
                [detail]="'marketplace.empty.noneBody' | translate"
              />
            } @else {
              <app-empty-state
                [title]="
                  query().q
                    ? ('marketplace.empty.noMatchQuery' | translate: { q: query().q })
                    : ('marketplace.empty.noMatch' | translate)
                "
                [detail]="'marketplace.empty.noMatchBody' | translate"
                [actionLabel]="'marketplace.filters.clear' | translate"
                (action)="clearFilters()"
              />
            }
          } @else {
            <div
              class="grid grid-cols-3 gap-4 min-[1440px]:grid-cols-4 max-w1024:grid-cols-2 max-[640px]:grid-cols-1"
              role="list"
              data-ui="marketplace-grid"
            >
              @for (listing of results(); track listing.id) {
                <app-listing-card
                  [listing]="listing"
                  [installation]="store.installationFor(listing.id)"
                />
              }
            </div>
          }
        </section>
      }
    </div>
  `,
})
export class MarketplacePage {
  protected readonly store = inject(MarketplaceStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly language = inject(LanguageService);

  protected readonly types: readonly ListingType[] = LISTING_TYPES;
  protected readonly prices: readonly PriceModel[] = PRICE_MODELS;
  protected readonly products: readonly ProductKey[] = PRODUCT_KEYS;
  protected readonly sortKeys: readonly SortKey[] = ['popular', 'newest', 'name'];

  private readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  /** The URL is the filter state: shareable, and it survives a reload. */
  protected readonly query = computed(() => queryFromParams(paramsOf(this.params())));
  protected readonly filtered = computed(() => hasActiveFilters(this.query()));

  /** What the search box shows while typing; the URL catches up after a short pause. */
  protected readonly searchDraft = linkedSignal(() => this.query().q);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly showSkeleton = skeletonState(() => this.store.listingsLoading());

  protected readonly categories = computed(() => categoriesIn(this.store.listings()));

  protected readonly results = computed(() =>
    sortListings(
      filterListings(this.store.listings(), this.query()),
      this.query().sort,
      this.language.current(),
    ),
  );

  /** Curated row, hidden while filtering so results stay at the top. */
  protected readonly featured = computed(() =>
    this.filtered()
      ? []
      : this.store
          .listings()
          .filter((listing) => listing.featured && listing.status === 'published')
          .sort((a, b) => b.popularity - a.popularity)
          .slice(0, 3),
  );

  protected readonly installedCount = computed(
    () => this.store.installations().filter((item) => item.status !== 'expired').length,
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      if (this.searchTimer) {
        clearTimeout(this.searchTimer);
      }
    });
  }

  protected onSearch(value: string): void {
    this.searchDraft.set(value);
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }
    this.searchTimer = setTimeout(() => this.setQuery({ q: value }), SEARCH_DEBOUNCE_MS);
  }

  protected toggleCategory(category: ListingCategory): void {
    this.setQuery({ categories: toggle(this.query().categories, category) });
  }

  protected togglePrice(price: PriceModel): void {
    this.setQuery({ prices: toggle(this.query().prices, price) });
  }

  protected toggleProduct(product: ProductKey): void {
    this.setQuery({ worksWith: toggle(this.query().worksWith, product) });
  }

  protected clearFilters(): void {
    this.searchDraft.set('');
    this.setQuery({ q: '', type: null, categories: [], prices: [], worksWith: [] });
  }

  protected setQuery(patch: Partial<ListingQuery>): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: paramsFromQuery({ ...this.query(), ...patch }),
      replaceUrl: true,
    });
  }

  protected segmentClass(active: boolean): string {
    const base =
      'h-8 shrink-0 cursor-pointer rounded-md border-0 px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors';
    return active
      ? `${base} bg-primary-light text-info`
      : `${base} bg-transparent text-text-muted hover:text-text`;
  }

  protected chipClass(active: boolean): string {
    const base =
      'h-8 shrink-0 cursor-pointer rounded-full border-[1.468px] px-3 text-[12px] font-semibold whitespace-nowrap transition-colors';
    return active
      ? `${base} border-primary bg-primary-light text-info`
      : `${base} border-border-button bg-surface text-text-muted hover:bg-surface-muted`;
  }
}
