import { Injectable, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../../core/auth/session.store';
import { valueOr } from '../../../shared/utils/resource-value';
import { MARKETPLACE_API } from '../data/marketplace-api';
import {
  Installation,
  Listing,
  PurchaseResult,
  QuoteRequest,
  ServiceRequest,
  SubscribeRequest,
} from '../models/marketplace.model';

/**
 * Marketplace state shared by the browse, details and Installed pages.
 *
 * Provided on the Marketplace routes, so it lives while the user moves between those pages and
 * every read is keyed on the active company — a company switch reloads all of it. Writes patch
 * the local copy with the server's answer instead of re-reading, so nothing flickers.
 */
@Injectable()
export class MarketplaceStore {
  private readonly api = inject(MARKETPLACE_API);
  private readonly session = inject(SessionStore);

  readonly isDemo = this.api.isDemo;

  /** Only the company owner may buy or connect (product decision; the server enforces it too). */
  readonly isOwner = computed(() => this.session.currentTenant()?.isOwner === true);

  private readonly companyKey = computed(() => this.session.currentTenant()?.tenantMembershipId);

  private readonly listingsResource = rxResource({
    params: () => this.companyKey(),
    stream: () => this.api.listings(),
    defaultValue: [] as Listing[],
  });

  private readonly installationsResource = rxResource({
    params: () => this.companyKey(),
    stream: () => this.api.installations(),
    defaultValue: [] as Installation[],
  });

  private readonly requestsResource = rxResource({
    params: () => this.companyKey(),
    stream: () => this.api.serviceRequests(),
    defaultValue: [] as ServiceRequest[],
  });

  readonly listings = computed(() => valueOr(this.listingsResource, [] as Listing[]));
  readonly installations = computed(() =>
    valueOr(this.installationsResource, [] as Installation[]),
  );
  readonly requests = computed(() => valueOr(this.requestsResource, [] as ServiceRequest[]));

  readonly listingsLoading = this.listingsResource.isLoading;
  readonly installationsLoading = computed(
    () => this.installationsResource.isLoading() || this.requestsResource.isLoading(),
  );
  readonly listingsFailed = computed(() => this.listingsResource.status() === 'error');

  private readonly listingsById = computed(
    () => new Map(this.listings().map((listing) => [listing.id, listing])),
  );

  readonly installationByListing = computed(
    () => new Map(this.installations().map((item) => [item.listingId, item])),
  );

  listingById(id: string): Listing | null {
    return this.listingsById().get(id) ?? null;
  }

  listingBySlug(slug: string): Listing | null {
    return this.listings().find((listing) => listing.slug === slug) ?? null;
  }

  installationFor(listingId: string): Installation | null {
    return this.installationByListing().get(listingId) ?? null;
  }

  reloadListings(): void {
    this.listingsResource.reload();
  }

  async subscribe(request: SubscribeRequest): Promise<PurchaseResult> {
    const result = await firstValueFrom(this.api.subscribe(request));
    this.remember(result.installation);
    return result;
  }

  async checkPayment(installationId: string): Promise<PurchaseResult> {
    const result = await firstValueFrom(this.api.checkPayment(installationId));
    this.remember(result.installation);
    return result;
  }

  async cancel(installationId: string): Promise<void> {
    this.remember(await firstValueFrom(this.api.cancel(installationId)));
  }

  async resume(installationId: string): Promise<void> {
    this.remember(await firstValueFrom(this.api.resume(installationId)));
  }

  async connect(listingId: string, approved: boolean): Promise<Installation | null> {
    const installation = await firstValueFrom(this.api.connect(listingId, approved));
    this.remember(installation);
    return installation;
  }

  async disconnect(installationId: string): Promise<void> {
    this.remember(await firstValueFrom(this.api.disconnect(installationId)));
  }

  async requestQuote(request: QuoteRequest): Promise<ServiceRequest> {
    const created = await firstValueFrom(this.api.requestQuote(request));
    this.requestsResource.update((list) => [
      created,
      ...(list ?? []).filter((r) => r.id !== created.id),
    ]);
    return created;
  }

  private remember(installation: Installation | null): void {
    if (!installation) {
      return;
    }
    this.installationsResource.update((list) => [
      ...(list ?? []).filter((item) => item.id !== installation.id),
      installation,
    ]);
  }
}
