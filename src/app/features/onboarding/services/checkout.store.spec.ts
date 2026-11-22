import { TestBed } from '@angular/core/testing';
import { CheckoutStore } from './checkout.store';

const KEY = 'brooch.onboarding.checkout';

describe('CheckoutStore', () => {
  afterEach(() => sessionStorage.clear());

  it('remembers that a purchase started on the Subscription page across a reload', () => {
    TestBed.inject(CheckoutStore).selectPackage('pkg-1', 'subscription');
    TestBed.inject(CheckoutStore).openOperation('op-1', null);
    expect(JSON.parse(sessionStorage.getItem(KEY) ?? '{}')).toEqual({
      packageId: 'pkg-1',
      operationId: 'op-1',
      flow: 'subscription',
    });

    TestBed.resetTestingModule();
    const reloaded = TestBed.inject(CheckoutStore);
    expect(reloaded.flow()).toBe('subscription');
    expect(reloaded.operationId()).toBe('op-1');
  });

  it('treats an older or unknown breadcrumb as onboarding, and clears back to it', () => {
    sessionStorage.setItem(KEY, JSON.stringify({ packageId: 'pkg-1', operationId: 'op-1' }));
    const store = TestBed.inject(CheckoutStore);
    expect(store.flow()).toBe('onboarding');

    store.openOperation('op-2', null, 'subscription');
    store.clear();
    expect(store.flow()).toBe('onboarding');
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });
});
