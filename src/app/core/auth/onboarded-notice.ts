import { Service } from '@angular/core';

const STORAGE_KEY = 'brooch.onboarding.justCompleted';

/** The toast the notice turns into on the first page the owner reaches after paying. */
export const PAYMENT_SUCCEEDED_TOAST = {
  tone: 'success',
  titleKey: 'onboarding.successToast.title',
  messageKey: 'onboarding.successToast.body',
} as const;

/** The same toast for a purchase that cost nothing — or when it is not known what was bought. */
export const PACKAGE_READY_TOAST = {
  tone: 'success',
  titleKey: 'onboarding.successToast.readyTitle',
  messageKey: 'onboarding.successToast.readyBody',
} as const;

/** What was completed: a payment is only celebrated as one when one was actually made. */
export type CompletedPurchase = 'paid' | 'free';

/** The toast for the purchase that was remembered; unknown is treated as "no payment claimed". */
export function completionToast(kind: CompletedPurchase | null) {
  return kind === 'paid' ? PAYMENT_SUCCEEDED_TOAST : PACKAGE_READY_TOAST;
}

/** Long enough to survive the sign-out and the trip to `/login`, short enough to never go stale. */
const NOTICE_TTL_MS = 10 * 60_000;

/**
 * Carries "your purchase just completed" past the end of the session that paid.
 *
 * Completion re-provisions the owner's roles, so that session ends — through the planned
 * hand-off, through a 401 the error pipeline turns into a sign-out, or both, and the hand-off
 * may finish with a full page load. A one-shot read would be spent by whichever page came
 * first and lost to the reload; instead the notice stays pending until the toast it raised has
 * actually been seen out, and only then is cleared.
 *
 * Only a timestamp and "paid" / "free" are stored — no token, no amount, no ids.
 */
@Service()
export class OnboardedNotice {
  remember(kind: CompletedPurchase = 'paid'): void {
    try {
      sessionStorage.setItem(STORAGE_KEY, `${Date.now()}:${kind}`);
    } catch {
      // Blocked storage only costs the toast on an unplanned sign-out; the URL flag still works.
    }
  }

  /** True while a completed purchase is waiting to be celebrated. Reading does not clear it. */
  pending(): boolean {
    try {
      const stored = Number((sessionStorage.getItem(STORAGE_KEY) ?? '').split(':')[0]);
      return Number.isFinite(stored) && stored > 0 && Date.now() - stored < NOTICE_TTL_MS;
    } catch {
      return false;
    }
  }

  /** Whether the remembered purchase was paid or free; null when nothing (readable) is pending. */
  kind(): CompletedPurchase | null {
    if (!this.pending()) {
      return null;
    }
    try {
      const kind = (sessionStorage.getItem(STORAGE_KEY) ?? '').split(':')[1];
      return kind === 'free' || kind === 'paid' ? kind : 'paid';
    } catch {
      return null;
    }
  }

  clear(): void {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing to clear when storage is unavailable.
    }
  }
}
