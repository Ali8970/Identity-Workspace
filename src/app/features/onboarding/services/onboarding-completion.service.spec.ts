import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { OnboardedNotice } from '../../../core/auth/onboarded-notice';
import { SessionStore } from '../../../core/auth/session.store';
import { CheckoutStore } from './checkout.store';
import { OnboardingCompletion } from './onboarding-completion.service';

function setUp(logout = vi.fn(() => of(undefined))) {
  const session = { markOnboardingComplete: vi.fn(), markAnonymous: vi.fn(), logout };
  const checkout = { clear: vi.fn() };
  const notice = { remember: vi.fn(), clear: vi.fn() };
  const router = { navigate: vi.fn().mockResolvedValue(true) };

  TestBed.configureTestingModule({
    providers: [
      { provide: SessionStore, useValue: session },
      { provide: CheckoutStore, useValue: checkout },
      { provide: OnboardedNotice, useValue: notice },
      { provide: Router, useValue: router },
    ],
  });

  return { completion: TestBed.inject(OnboardingCompletion), session, checkout, notice, router };
}

// A developer company's only package is free: activation answers no payment and asks the owner
// to sign in again, so the new Developer Portal entitlement is in the next session.
const freeActivation = {
  requiresReauthentication: true,
  requiresPayment: false,
  completionUrl: null,
};

describe('OnboardingCompletion', () => {
  it('signs the owner out after a free package and sends them to sign in', () => {
    const { completion, session, checkout, notice, router } = setUp();

    completion.finish(freeActivation);

    expect(session.markOnboardingComplete).toHaveBeenCalledTimes(1);
    expect(checkout.clear).toHaveBeenCalledTimes(1);
    expect(notice.remember).toHaveBeenCalledWith('free');
    expect(session.logout).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { onboarded: '1' },
      replaceUrl: true,
    });
  });

  it('still sends the owner to sign in when the sign-out fails', () => {
    const { completion, session, router } = setUp(
      vi.fn(() => throwError(() => new Error('offline'))),
    );

    completion.finish(freeActivation);

    expect(session.markAnonymous).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { onboarded: '1' },
      replaceUrl: true,
    });
  });

  it('finishes only once when Continue is pressed twice', () => {
    const { completion, session } = setUp();

    completion.finish(freeActivation);
    completion.finish(freeActivation);

    expect(session.logout).toHaveBeenCalledTimes(1);
  });
});
