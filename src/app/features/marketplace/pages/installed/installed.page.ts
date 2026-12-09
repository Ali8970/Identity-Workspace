import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { SessionStore } from '../../../../core/auth/session.store';
import { isHandledApiError } from '../../../../core/error/error.model';
import { LanguageService } from '../../../../core/i18n/language.service';
import { PERMISSIONS } from '../../../../constants/app.constants';
import { ConfirmDialog } from '../../../../shared/ui/confirm-dialog/confirm-dialog';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { PageHeader } from '../../../../shared/ui/page-header/page-header';
import { skeletonState } from '../../../../shared/ui/skeleton/skeleton-state';
import { ToastService } from '../../../../shared/ui/toast/toast.service';
import { formatDay } from '../../../../shared/utils/format-date-time';
import { Installation, Listing, ServiceRequest } from '../../models/marketplace.model';
import { installationPill, requestPill } from '../../models/marketplace-state';
import { MarketplaceStore } from '../../services/marketplace.store';
import { DemoBanner } from '../../ui/demo-banner';
import { ListingMark } from '../../ui/listing-mark';
import { LocalizePipe } from '../../ui/localize.pipe';
import { SECONDARY_BUTTON } from '../../ui/marketplace-dialog';
import { StatusPillView } from '../../ui/status-pill';
import { InstalledSkeleton } from './installed.skeleton';

type Tab = 'subscriptions' | 'connections' | 'requests';
const TABS: readonly Tab[] = ['subscriptions', 'connections', 'requests'];

interface Row<T> {
  item: T;
  listing: Listing;
}

interface Confirm {
  kind: 'cancel' | 'disconnect';
  installation: Installation;
  name: string;
}

/** `/marketplace/installed` — what the company added, its state, and what can be done next. */
@Component({
  selector: 'app-installed-page',
  imports: [
    TranslatePipe,
    RouterLink,
    ConfirmDialog,
    EmptyState,
    PageHeader,
    DemoBanner,
    ListingMark,
    LocalizePipe,
    StatusPillView,
    InstalledSkeleton,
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

      <app-page-header
        [title]="'marketplace.installed.title' | translate"
        [description]="
          (store.isOwner()
            ? 'marketplace.installed.subtitle'
            : 'marketplace.installed.subtitleMember'
          ) | translate
        "
      >
        @if (canSeeBilling()) {
          <a routerLink="/subscription" [class]="secondaryButton">
            {{ 'marketplace.installed.billing' | translate }}
          </a>
        }
      </app-page-header>

      @if (store.isDemo) {
        <app-demo-banner />
      }

      @if (showSkeleton()) {
        <app-installed-skeleton [label]="'marketplace.loading' | translate" />
      } @else {
        <div
          class="inline-flex w-fit max-w-full overflow-x-auto rounded-lg border-[1.468px] border-border-button bg-surface p-1"
          role="group"
          [attr.aria-label]="'marketplace.installed.tabs' | translate"
        >
          @for (key of tabs; track key) {
            <button
              type="button"
              [class]="tabClass(key)"
              [attr.aria-pressed]="tab() === key"
              [attr.data-tab]="key"
              (click)="selectTab(key)"
            >
              {{ 'marketplace.installed.tab.' + key | translate: { count: counts()[key] } }}
            </button>
          }
        </div>

        <section
          class="rounded-2xl border-[1.468px] border-border-button bg-surface"
          [attr.aria-label]="
            'marketplace.installed.tab.' + tab() | translate: { count: counts()[tab()] }
          "
        >
          @switch (tab()) {
            @case ('subscriptions') {
              @for (row of subscriptions(); track row.item.id) {
                <div
                  class="flex flex-wrap items-center gap-3 border-b border-border-subtle px-5 py-4 last:border-b-0"
                  data-ui="installed-row"
                >
                  <app-listing-mark [listing]="row.listing" />
                  <div class="min-w-0 flex-1">
                    <a
                      class="text-[14px] font-bold text-text no-underline hover:text-primary"
                      [routerLink]="['/marketplace', row.listing.slug]"
                    >
                      {{ row.listing.name | localize }}
                    </a>
                    <p class="m-0 mt-0.5 text-[12px] text-text-muted">
                      {{ subscriptionLine(row) }}
                    </p>
                  </div>
                  <app-status-pill [pill]="pillFor(row.item)" />
                  @if (store.isOwner()) {
                    <div class="flex flex-wrap gap-2">
                      @if (row.item.included) {
                        <span class="text-[12px] text-text-muted">{{
                          'marketplace.installed.included' | translate
                        }}</span>
                      } @else if (row.item.status === 'expired') {
                        <a
                          [class]="secondaryButton"
                          [routerLink]="['/marketplace', row.listing.slug]"
                        >
                          {{ 'marketplace.action.subscribe' | translate }}
                        </a>
                      } @else if (row.item.status === 'pendingPayment') {
                        <button
                          type="button"
                          [class]="secondaryButton"
                          [disabled]="busyId() === row.item.id"
                          (click)="checkPayment(row.item)"
                        >
                          {{ 'marketplace.action.checkPayment' | translate }}
                        </button>
                      } @else if (row.item.cancelAtPeriodEnd) {
                        <button
                          type="button"
                          [class]="secondaryButton"
                          [disabled]="busyId() === row.item.id"
                          (click)="resume(row.item)"
                        >
                          {{ 'marketplace.action.resume' | translate }}
                        </button>
                      } @else {
                        <button
                          type="button"
                          [class]="secondaryButton"
                          (click)="askConfirm('cancel', row)"
                        >
                          {{ 'marketplace.installed.cancel' | translate }}
                        </button>
                      }
                    </div>
                  }
                </div>
              } @empty {
                <app-empty-state
                  [title]="'marketplace.installed.empty.subscriptions' | translate"
                  [actionLabel]="'marketplace.installed.browse' | translate"
                  (action)="browse()"
                />
              }
            }
            @case ('connections') {
              @for (row of connections(); track row.item.id) {
                <div
                  class="flex flex-wrap items-center gap-3 border-b border-border-subtle px-5 py-4 last:border-b-0"
                  data-ui="installed-row"
                >
                  <app-listing-mark [listing]="row.listing" />
                  <div class="min-w-0 flex-1">
                    <a
                      class="text-[14px] font-bold text-text no-underline hover:text-primary"
                      [routerLink]="['/marketplace', row.listing.slug]"
                    >
                      {{ row.listing.name | localize }}
                    </a>
                    <p class="m-0 mt-0.5 text-[12px] text-text-muted">
                      {{ 'marketplace.level.' + row.listing.integrationLevel | translate }}
                    </p>
                  </div>
                  <app-status-pill [pill]="connectionPill(row.item)" />
                  @if (store.isOwner()) {
                    <div class="flex flex-wrap gap-2">
                      @if (row.item.connection === 'connected') {
                        <button
                          type="button"
                          [class]="secondaryButton"
                          (click)="askConfirm('disconnect', row)"
                        >
                          {{ 'marketplace.installed.disconnect' | translate }}
                        </button>
                      } @else {
                        <a
                          [class]="secondaryButton"
                          [routerLink]="['/marketplace', row.listing.slug]"
                        >
                          {{
                            (row.item.connection === 'notConnected'
                              ? 'marketplace.action.connect'
                              : 'marketplace.action.reconnect'
                            ) | translate
                          }}
                        </a>
                      }
                    </div>
                  }
                </div>
              } @empty {
                <app-empty-state
                  [title]="'marketplace.installed.empty.connections' | translate"
                  [actionLabel]="'marketplace.installed.browse' | translate"
                  (action)="browse()"
                />
              }
            }
            @case ('requests') {
              @for (row of requests(); track row.item.id) {
                <div
                  class="flex flex-wrap items-center gap-3 border-b border-border-subtle px-5 py-4 last:border-b-0"
                  data-ui="installed-row"
                >
                  <app-listing-mark [listing]="row.listing" />
                  <div class="min-w-0 flex-1">
                    <a
                      class="text-[14px] font-bold text-text no-underline hover:text-primary"
                      [routerLink]="['/marketplace', row.listing.slug]"
                    >
                      {{ row.listing.name | localize }}
                    </a>
                    <p class="m-0 mt-0.5 text-[12px] text-text-muted">
                      {{ requestLine(row.item) }}
                    </p>
                  </div>
                  <app-status-pill [pill]="requestPillFor(row.item)" />
                </div>
              } @empty {
                <app-empty-state
                  [title]="'marketplace.installed.empty.requests' | translate"
                  [actionLabel]="'marketplace.installed.browse' | translate"
                  (action)="browse()"
                />
              }
            }
          }
        </section>
      }

      @if (confirm(); as pending) {
        <app-confirm-dialog
          [title]="'marketplace.installed.confirm.' + pending.kind + 'Title'"
          [body]="'marketplace.installed.confirm.' + pending.kind + 'Body'"
          [bodyParams]="{ name: pending.name, date: day(pending.installation.periodEnd) }"
          [confirmLabel]="'marketplace.installed.' + pending.kind"
          [destructive]="true"
          [busy]="busyId() === pending.installation.id"
          (confirmed)="runConfirm(pending)"
          (cancelled)="confirm.set(null)"
        />
      }
    </div>
  `,
})
export class InstalledPage {
  protected readonly store = inject(MarketplaceStore);
  private readonly session = inject(SessionStore);
  private readonly language = inject(LanguageService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly tabs = TABS;
  protected readonly secondaryButton = SECONDARY_BUTTON;

  private readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  protected readonly tab = computed<Tab>(
    () => TABS.find((key) => key === this.params().get('tab')) ?? 'subscriptions',
  );

  protected readonly showSkeleton = skeletonState(
    () => this.store.listingsLoading() || this.store.installationsLoading(),
  );

  protected readonly confirm = signal<Confirm | null>(null);
  protected readonly busyId = signal<string | null>(null);

  protected readonly subscriptions = computed(() =>
    this.rows(this.store.installations().filter((item) => item.planId !== null || item.included)),
  );
  protected readonly connections = computed(() =>
    this.rows(this.store.installations().filter((item) => item.connection !== null)),
  );
  protected readonly requests = computed(() => this.rows(this.store.requests()));

  protected readonly counts = computed<Record<Tab, number>>(() => ({
    subscriptions: this.subscriptions().length,
    connections: this.connections().length,
    requests: this.requests().length,
  }));

  protected canSeeBilling(): boolean {
    return (
      this.session.hasPermission(PERMISSIONS.subscriptionsRead) ||
      this.session.hasPermission(PERMISSIONS.subscriptionsManage)
    );
  }

  protected tabClass(key: Tab): string {
    const base =
      'h-8 shrink-0 cursor-pointer rounded-md border-0 px-3.5 text-[13px] font-semibold whitespace-nowrap';
    return this.tab() === key
      ? `${base} bg-primary-light text-info`
      : `${base} bg-transparent text-text-muted hover:text-text`;
  }

  protected askConfirm(kind: Confirm['kind'], row: Row<Installation>): void {
    const name = this.language.pick(row.listing.name.ar, row.listing.name.en);
    this.confirm.set({ kind, installation: row.item, name });
  }

  protected selectTab(tab: Tab): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: tab === 'subscriptions' ? null : tab },
      replaceUrl: true,
    });
  }

  protected browse(): void {
    void this.router.navigate(['/marketplace']);
  }

  protected pillFor(installation: Installation) {
    return installationPill(installation);
  }

  /** On the connections tab the connection is the story, not the billing. */
  protected connectionPill(installation: Installation) {
    return installationPill({ ...installation, status: 'active', cancelAtPeriodEnd: false });
  }

  protected requestPillFor(request: ServiceRequest) {
    return requestPill(request.status);
  }

  protected day(value: string | null): string {
    return formatDay(value, this.language.current()) ?? '';
  }

  protected subscriptionLine(row: Row<Installation>): string {
    const plan = row.listing.plans.find((p) => p.id === row.item.planId);
    const parts: string[] = [];
    if (plan) {
      parts.push(this.language.pick(plan.name.ar, plan.name.en));
    }
    if (row.item.periodEnd && row.item.status !== 'expired' && !row.item.cancelAtPeriodEnd) {
      const date = this.day(row.item.periodEnd);
      const key = row.item.status === 'trial' ? 'trialEnds' : 'renews';
      parts.push(this.translate.instant(`marketplace.installed.${key}`, { date }));
    }
    return parts.join(' · ');
  }

  protected requestLine(request: ServiceRequest): string {
    return [request.city, this.day(request.preferredDate)].filter(Boolean).join(' · ');
  }

  protected async runConfirm(pending: Confirm): Promise<void> {
    await this.run(pending.installation, async () => {
      if (pending.kind === 'cancel') {
        await this.store.cancel(pending.installation.id);
      } else {
        await this.store.disconnect(pending.installation.id);
      }
      this.confirm.set(null);
      this.toast.show({
        tone: 'success',
        titleKey: `marketplace.toast.${pending.kind}Title`,
        messageKey: `marketplace.toast.${pending.kind}Body`,
      });
    });
  }

  protected resume(installation: Installation): Promise<void> {
    return this.run(installation, async () => {
      await this.store.resume(installation.id);
      this.toast.show({
        tone: 'success',
        titleKey: 'marketplace.toast.resumedTitle',
        messageKey: 'marketplace.toast.resumedBody',
      });
    });
  }

  protected checkPayment(installation: Installation): Promise<void> {
    return this.run(installation, async () => {
      await this.store.checkPayment(installation.id);
    });
  }

  private async run(installation: Installation, work: () => Promise<void>): Promise<void> {
    if (this.busyId()) {
      return;
    }
    this.busyId.set(installation.id);
    try {
      await work();
    } catch (error: unknown) {
      if (!isHandledApiError(error)) {
        throw error;
      }
    } finally {
      this.busyId.set(null);
    }
  }

  private rows<T extends { listingId: string }>(items: readonly T[]): Row<T>[] {
    return items
      .map((item) => ({ item, listing: this.store.listingById(item.listingId) }))
      .filter((row): row is Row<T> => row.listing !== null);
  }
}
