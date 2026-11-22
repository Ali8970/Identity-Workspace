import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { GlobalErrorService } from '../../../core/error/global-error.service';
import { PendingOperationView, SubscriptionChangeResult } from '../../../models/subscription.model';
import { CheckoutStore } from '../../onboarding/services/checkout.store';
import { OnboardingCompletion } from '../../onboarding/services/onboarding-completion.service';
import { SubscriptionPurchase } from './subscription-purchase.service';
import { SubscriptionService } from './subscription.service';

function result(overrides: Partial<SubscriptionChangeResult> = {}): SubscriptionChangeResult {
  return {
    operationId: 'op-1',
    status: 'PendingPayment',
    requiresPayment: true,
    paymentConfiguration: { provider: 'Moyasar', publishableKey: 'pk', tokenizationUrl: 'https://x' },
    redirectUrl: null,
    amount: 20250,
    currency: 'SAR',
    targetPackageId: 'pkg-1',
    paymentExpiresAt: null,
    subscriptionId: null,
    requiresReauthentication: false,
    ...overrides,
  };
}

describe('SubscriptionPurchase', () => {
  let start: ReturnType<typeof vi.fn>;
  let finish: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.fn>;

  function setup(answer: Observable<SubscriptionChangeResult>) {
    start = vi.fn(() => answer);
    finish = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTranslateService({ lang: 'en', fallbackLang: 'en' }),
        { provide: SubscriptionService, useValue: { start } },
        { provide: OnboardingCompletion, useValue: { finish } },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true) as never;
    return TestBed.inject(SubscriptionPurchase);
  }

  afterEach(() => sessionStorage.clear());

  it('takes a paid purchase to the Subscription card step and marks the flow', async () => {
    const purchase = setup(of(result()));
    await expect(purchase.start('pkg-1')).resolves.toEqual({ kind: 'leaving' });
    expect(start).toHaveBeenCalledWith('pkg-1');
    expect(navigate).toHaveBeenCalledWith(['/subscription/payment'], {
      queryParams: { operationId: 'op-1' },
    });
    expect(TestBed.inject(CheckoutStore).flow()).toBe('subscription');
  });

  it('finishes a free purchase back on the Subscription page, honouring re-authentication', async () => {
    const free = result({ requiresPayment: false, paymentConfiguration: null, requiresReauthentication: true });
    const purchase = setup(of(free));
    await expect(purchase.start('pkg-1')).resolves.toEqual({ kind: 'leaving' });
    expect(finish).toHaveBeenCalledWith(free, '/subscription?updated=1');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('refuses to improvise when a payment is required but nothing can take a card', async () => {
    const purchase = setup(of(result({ paymentConfiguration: null })));
    const show = vi.spyOn(TestBed.inject(GlobalErrorService), 'show');
    await expect(purchase.start('pkg-1')).resolves.toEqual({
      kind: 'refused',
      code: 'Checkout.ConfigurationMissing',
    });
    expect(show).toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('hands back the server’s refusal code so the page can read again', async () => {
    const purchase = setup(throwError(() => ({ code: 'Subscription.Renewal.NotYetAllowed' })));
    await expect(purchase.start('pkg-1')).resolves.toEqual({
      kind: 'refused',
      code: 'Subscription.Renewal.NotYetAllowed',
    });
  });

  it('resumes an open purchase on the card step, or on the processing screen once paid', () => {
    const purchase = setup(of(result()));
    const pending = { operationId: 'op-9', targetPackageId: 'pkg-1', isPayable: true } as PendingOperationView;
    purchase.resume(pending);
    expect(navigate).toHaveBeenCalledWith(['/subscription/payment'], { queryParams: { operationId: 'op-9' } });
    purchase.resume({ ...pending, isPayable: false });
    expect(navigate).toHaveBeenLastCalledWith(['/onboarding/payment-processing'], {
      queryParams: { operationId: 'op-9' },
    });
    expect(TestBed.inject(CheckoutStore).flow()).toBe('subscription');
    expect(start).not.toHaveBeenCalled();
  });
});
