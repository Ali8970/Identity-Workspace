import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { SessionStore } from '../../../../core/auth/session.store';
import { failureStatus } from '../../../../core/error/error.model';
import { PERMISSIONS } from '../../../../constants/app.constants';
import { AvailablePackageView } from '../../../../models/subscription.model';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { ErrorPanel } from '../../../../shared/ui/error-panel/error-panel';
import { PageHeader } from '../../../../shared/ui/page-header/page-header';
import { skeletonState } from '../../../../shared/ui/skeleton/skeleton-state';
import { valueOr } from '../../../../shared/utils/resource-value';
import { PackageCard } from '../../../onboarding/ui/package-card';
import { SubscriptionPurchase } from '../../services/subscription-purchase.service';
import { SubscriptionService } from '../../services/subscription.service';
import { SubscriptionPackagesSkeleton } from './subscription-packages.skeleton';

/**
 * Choosing a package from the workspace — the way out of a free trial, or back in after a term
 * ran out. The cards are the onboarding ones; which packages can be picked is the server's
 * verdict (`isAvailable`), and whether it is free or paid is decided by the purchase response.
 */
@Component({
  selector: 'app-subscription-packages-page',
  imports: [
    TranslatePipe,
    RouterLink,
    PageHeader,
    ErrorPanel,
    EmptyState,
    SubscriptionPackagesSkeleton,
    PackageCard,
  ],
  template: `
    <div>
      <a routerLink="/subscription" class="mb-2 inline-flex text-[13px] font-semibold text-info-text">
        {{ 'subscription.backToSubscription' | translate }}
      </a>
      <app-page-header
        [title]="'subscription.packages.title' | translate"
        [description]="'subscription.packages.lead' | translate"
      />

      @if (!canManage()) {
        <app-error-panel
          [title]="'subscription.packages.noAccess' | translate"
          [detail]="'subscription.askOwner' | translate"
        />
      } @else if (showSkeleton()) {
        <app-subscription-packages-skeleton [label]="'subscription.packages.loading' | translate" />
      } @else if (loadFailed()) {
        <app-error-panel
          [title]="(loadDenied() ? 'subscription.packages.noAccess' : 'subscription.packages.loadFailed') | translate"
          [detail]="loadDenied() ? ('subscription.askOwner' | translate) : undefined"
          [retryLabel]="loadDenied() ? undefined : ('common.retry' | translate)"
          (retry)="packages.reload()"
        />
      } @else if (list().length === 0) {
        <app-empty-state
          [title]="'subscription.packages.emptyTitle' | translate"
          [detail]="'subscription.packages.emptyBody' | translate"
        />
      } @else {
        <h2 id="subscription-packages-heading" class="visually-hidden">
          {{ 'subscription.packages.title' | translate }}
        </h2>
        <div class="auth-package-list" role="radiogroup" aria-labelledby="subscription-packages-heading">
          @for (pkg of list(); track pkg.packageId) {
            <app-package-card
              [package]="pkg"
              [selected]="selectedId() === pkg.packageId"
              [busy]="starting()"
              (chosen)="selectedId.set($event.packageId)"
            />
          }
        </div>
        <div class="mt-4 flex flex-wrap items-center justify-end gap-3">
          <p class="m-0 text-[12px] text-text-muted">{{ hint() | translate }}</p>
          <button
            type="button"
            class="btn-primary inline-flex h-9 cursor-pointer items-center rounded-lg border-0 px-3.5 text-[13px] font-semibold text-on-primary disabled:cursor-not-allowed disabled:opacity-50"
            [disabled]="selected() === null || starting()"
            [attr.aria-busy]="starting()"
            (click)="continue()"
          >
            {{ action() | translate }}
          </button>
        </div>
      }
    </div>
  `,
})
export class SubscriptionPackagesPage {
  private readonly subscriptions = inject(SubscriptionService);
  private readonly purchase = inject(SubscriptionPurchase);
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);

  protected readonly canManage = computed(() =>
    this.session.hasPermission(PERMISSIONS.subscriptionsManage),
  );

  protected readonly packages = rxResource({
    params: () => (this.canManage() ? this.session.currentTenant()?.tenantMembershipId : undefined),
    stream: () => this.subscriptions.loadPackages(),
    defaultValue: [] as AvailablePackageView[],
  });

  protected readonly list = computed(() => valueOr(this.packages, []));
  protected readonly showSkeleton = skeletonState(() => this.packages.isLoading());
  protected readonly loadFailed = computed(() => this.packages.status() === 'error');
  protected readonly loadDenied = computed(() => failureStatus(this.packages.error()) === 403);

  protected readonly selectedId = signal<string | null>(null);
  protected readonly selected = computed(
    () => this.list().find((pkg) => pkg.packageId === this.selectedId()) ?? null,
  );
  protected readonly starting = signal(false);

  /** The catalogue's `requiresPayment` only picks the wording; the purchase response decides. */
  protected readonly action = computed(() =>
    this.selected()?.requiresPayment ? 'subscription.packages.toPayment' : 'subscription.packages.start',
  );
  protected readonly hint = computed(() => {
    const pkg = this.selected();
    if (pkg === null) {
      return 'subscription.packages.hintNone';
    }
    return pkg.requiresPayment ? 'subscription.packages.hintPay' : 'subscription.packages.hintFree';
  });

  protected async continue(): Promise<void> {
    const pkg = this.selected();
    if (pkg === null || this.starting()) {
      return;
    }
    this.starting.set(true);
    const outcome = await this.purchase.start(pkg.packageId);
    if (outcome.kind === 'leaving') {
      return;
    }
    this.starting.set(false);
    if (outcome.code === 'SubscriptionOperation.AlreadyPending') {
      // A purchase is already open; the Subscription page offers to continue it.
      void this.router.navigate(['/subscription']);
    }
  }
}
