import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import {
  Installation,
  Listing,
  PurchaseResult,
  QuoteRequest,
  ServiceRequest,
  SubscribeRequest,
} from '../models/marketplace.model';

/**
 * Everything the Marketplace pages need from a backend.
 *
 * M0 provides `MockMarketplaceApi` (in-memory, labelled demo). M1 adds an HTTP implementation of
 * the same interface against `/api/v1/marketplace/*`; pages do not change. The real one never
 * sends a price, an amount or a status — only ids and choices, like the subscription API.
 */
export interface MarketplaceApi {
  /** True while the data is fictional; drives the demo banner and the demo rating label. */
  readonly isDemo: boolean;

  listings(): Observable<Listing[]>;
  installations(): Observable<Installation[]>;
  serviceRequests(): Observable<ServiceRequest[]>;

  subscribe(request: SubscribeRequest): Observable<PurchaseResult>;
  /** Re-reads a purchase whose payment was still being confirmed. */
  checkPayment(installationId: string): Observable<PurchaseResult>;
  /** Cancels at the end of the paid period; access continues until then. */
  cancel(installationId: string): Observable<Installation>;
  resume(installationId: string): Observable<Installation>;

  /**
   * Connects a listing. `approved` is the owner's answer on the consent step; a denial leaves
   * the listing unconnected and is not an error.
   */
  connect(listingId: string, approved: boolean): Observable<Installation | null>;
  disconnect(installationId: string): Observable<Installation>;

  requestQuote(request: QuoteRequest): Observable<ServiceRequest>;
}

export const MARKETPLACE_API = new InjectionToken<MarketplaceApi>('MARKETPLACE_API');
