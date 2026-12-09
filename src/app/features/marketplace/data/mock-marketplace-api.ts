import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { Observable, defer, of } from 'rxjs';
import {
  Installation,
  Listing,
  PurchaseResult,
  QuoteRequest,
  ServiceRequest,
  SubscribeRequest,
} from '../models/marketplace.model';
import { MarketplaceApi } from './marketplace-api';
import { MOCK_LISTINGS } from './mock/listings.mock';

/** Simulated network time, so loading states are seen. Tests set it to 0. */
export const MOCK_LATENCY_MS = new InjectionToken<number>('MOCK_LATENCY_MS', {
  factory: () => 450,
});

/**
 * Failure journeys for the demo, picked with `?demo=` on the first Marketplace URL opened:
 * - `fail-payment`: the card is declined;
 * - `pending`: the payment is still being confirmed, and confirms on "Check again";
 * - `integration-error`: a connection comes back needing attention;
 * - `expired`: Advanced Reports starts as an expired subscription;
 * - `none`: back to the happy path.
 */
export type DemoScenario = 'none' | 'fail-payment' | 'pending' | 'integration-error' | 'expired';

const SCENARIOS: readonly DemoScenario[] = [
  'none',
  'fail-payment',
  'pending',
  'integration-error',
  'expired',
];

export function parseScenario(value: string | null | undefined): DemoScenario | null {
  return SCENARIOS.find((scenario) => scenario === value) ?? null;
}

const DAY_MS = 86_400_000;

/** A payment takes longer than a read, as a real card authorisation does. */
const PAYMENT_LATENCY_FACTOR = 5;

function isoDate(offsetDays: number): string {
  return new Date(Date.now() + offsetDays * DAY_MS).toISOString().slice(0, 10);
}

/**
 * The M0 Marketplace backend: fictional listings and an in-memory company state that lasts for
 * the browser session (a reload starts over). Provided on the Marketplace routes only, so none
 * of it ships in the initial bundle and the rest of the app never sees it.
 */
@Injectable()
export class MockMarketplaceApi implements MarketplaceApi {
  private readonly latency = inject(MOCK_LATENCY_MS);

  readonly isDemo = true;
  private readonly scenario = signal<DemoScenario>('none');
  private sequence = 0;

  private readonly installed = signal<Installation[]>([
    {
      id: 'ins-ejar',
      listingId: 'lst-ejar',
      planId: null,
      period: null,
      status: 'active',
      cancelAtPeriodEnd: false,
      periodEnd: null,
      connection: 'connected',
      included: true,
    },
    {
      id: 'ins-esign',
      listingId: 'lst-esign',
      planId: 'sign-basic',
      period: 'monthly',
      status: 'trial',
      cancelAtPeriodEnd: false,
      periodEnd: isoDate(5),
      connection: 'connected',
      included: false,
    },
  ]);

  private readonly requests = signal<ServiceRequest[]>([
    {
      id: 'req-photo',
      listingId: 'lst-photography',
      cityId: '',
      city: { ar: 'الرياض', en: 'Riyadh' },
      preferredDate: isoDate(3),
      notes: '',
      contactName: '',
      contactEmail: '',
      status: 'quoted',
      createdAt: isoDate(-2),
    },
  ]);

  /** Applies a `?demo=` scenario; called by the Marketplace route on entry. */
  applyScenario(scenario: DemoScenario): void {
    this.scenario.set(scenario);
    if (scenario === 'expired' && !this.find('lst-reports')) {
      this.upsert({
        id: this.nextId('ins'),
        listingId: 'lst-reports',
        planId: 'reports-monthly',
        period: 'monthly',
        status: 'expired',
        cancelAtPeriodEnd: false,
        periodEnd: isoDate(-3),
        connection: null,
        included: false,
      });
    }
  }

  listings(): Observable<Listing[]> {
    return this.respond(() => [...MOCK_LISTINGS]);
  }

  installations(): Observable<Installation[]> {
    return this.respond(() => [...this.installed()]);
  }

  serviceRequests(): Observable<ServiceRequest[]> {
    return this.respond(() => [...this.requests()]);
  }

  subscribe(request: SubscribeRequest): Observable<PurchaseResult> {
    return this.respond((): PurchaseResult => {
      const listing = this.listing(request.listingId);
      const plan = listing.plans.find((p) => p.id === request.planId);
      if (!plan) {
        throw new Error(`Unknown plan ${request.planId}`);
      }
      const scenario = this.scenario();
      if (scenario === 'fail-payment' && plan.trialDays === null) {
        return { outcome: 'failed', installation: null };
      }
      const trial = plan.trialDays !== null;
      const existing = this.find(listing.id);
      const installation: Installation = {
        id: existing?.id ?? this.nextId('ins'),
        listingId: listing.id,
        planId: plan.id,
        period: request.period,
        status: scenario === 'pending' && !trial ? 'pendingPayment' : trial ? 'trial' : 'active',
        cancelAtPeriodEnd: false,
        periodEnd: isoDate(trial ? plan.trialDays! : request.period === 'annual' ? 365 : 30),
        connection:
          listing.integrationLevel === 'api' || listing.integrationLevel === 'outbound'
            ? 'notConnected'
            : null,
        included: false,
      };
      this.upsert(installation);
      return {
        outcome: installation.status === 'pendingPayment' ? 'pending' : 'success',
        installation,
      };
    }, PAYMENT_LATENCY_FACTOR);
  }

  checkPayment(installationId: string): Observable<PurchaseResult> {
    return this.respond((): PurchaseResult => {
      const current = this.byId(installationId);
      if (current.status !== 'pendingPayment') {
        return { outcome: 'success', installation: current };
      }
      const installation: Installation = { ...current, status: 'active' };
      this.upsert(installation);
      return { outcome: 'success', installation };
    });
  }

  cancel(installationId: string): Observable<Installation> {
    return this.respond(() => this.patch(installationId, { cancelAtPeriodEnd: true }));
  }

  resume(installationId: string): Observable<Installation> {
    return this.respond(() => this.patch(installationId, { cancelAtPeriodEnd: false }));
  }

  connect(listingId: string, approved: boolean): Observable<Installation | null> {
    return this.respond((): Installation | null => {
      const listing = this.listing(listingId);
      const existing = this.find(listingId);
      if (!approved) {
        return existing ?? null;
      }
      const connection = this.scenario() === 'integration-error' ? 'needsAttention' : 'connected';
      const installation: Installation = existing
        ? { ...existing, connection }
        : {
            id: this.nextId('ins'),
            listingId: listing.id,
            planId: null,
            period: null,
            status: 'active',
            cancelAtPeriodEnd: false,
            periodEnd: null,
            connection,
            included: false,
          };
      this.upsert(installation);
      return installation;
    });
  }

  disconnect(installationId: string): Observable<Installation> {
    return this.respond(() => this.patch(installationId, { connection: 'disconnected' }));
  }

  requestQuote(request: QuoteRequest): Observable<ServiceRequest> {
    return this.respond((): ServiceRequest => {
      this.listing(request.listingId);
      const created: ServiceRequest = {
        id: this.nextId('req'),
        ...request,
        status: 'sent',
        createdAt: isoDate(0),
      };
      this.requests.update((list) => [created, ...list]);
      return created;
    });
  }

  /**
   * Runs `work` once the simulated latency has passed after subscription (never on call). A plain
   * timer rather than rxjs `delay`, which would pull the rxjs scheduler into the initial bundle.
   */
  private respond<T>(work: () => T, factor = 1): Observable<T> {
    const answer = defer(() => of(work()));
    const wait = this.latency * factor;
    if (wait <= 0) {
      return answer;
    }
    return new Observable<T>((subscriber) => {
      const timer = setTimeout(() => answer.subscribe(subscriber), wait);
      return () => clearTimeout(timer);
    });
  }

  private listing(listingId: string): Listing {
    const listing = MOCK_LISTINGS.find((item) => item.id === listingId);
    if (!listing) {
      throw new Error(`Unknown listing ${listingId}`);
    }
    return listing;
  }

  private find(listingId: string): Installation | undefined {
    return this.installed().find((item) => item.listingId === listingId);
  }

  private byId(installationId: string): Installation {
    const installation = this.installed().find((item) => item.id === installationId);
    if (!installation) {
      throw new Error(`Unknown installation ${installationId}`);
    }
    return installation;
  }

  private patch(installationId: string, changes: Partial<Installation>): Installation {
    const installation = { ...this.byId(installationId), ...changes };
    this.upsert(installation);
    return installation;
  }

  private upsert(installation: Installation): void {
    this.installed.update((list) => {
      const others = list.filter((item) => item.id !== installation.id);
      return [...others, installation];
    });
  }

  private nextId(prefix: string): string {
    this.sequence += 1;
    return `${prefix}-demo-${this.sequence}`;
  }
}
