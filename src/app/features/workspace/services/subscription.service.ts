import { Service, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { SubscriptionApi } from '../../../core/api/subscription-api.service';
import {
  AvailablePackageView,
  CurrentSubscriptionView,
  SubscriptionChangeResult,
  SubscriptionRenewalPreviewView,
} from '../../../models/subscription.model';
import { sortPackagesByDisplayOrder } from '../../../shared/utils/package-display-order';

/** The workspace Subscription pages' view of the Subscription API. */
@Service()
export class SubscriptionService {
  private readonly api = inject(SubscriptionApi);

  /** The live term and any purchase still open. */
  loadCurrent(): Observable<CurrentSubscriptionView> {
    return this.api.current();
  }

  /** Whether the live term can be renewed now, and what renewing would change. */
  loadRenewalPreview(): Observable<SubscriptionRenewalPreviewView> {
    return this.api.renewalPreview();
  }

  /** The packages this company may buy, in the server's display order. */
  loadPackages(): Observable<AvailablePackageView[]> {
    return this.api
      .availablePackages()
      .pipe(map((packages) => sortPackagesByDisplayOrder(packages)));
  }

  /**
   * Renewing is buying the current package again: the server sees the same package and makes
   * it a renewal. Any other package replaces a free trial. The package id is the whole body.
   */
  start(packageId: string): Observable<SubscriptionChangeResult> {
    return this.api.start({ packageId });
  }
}
