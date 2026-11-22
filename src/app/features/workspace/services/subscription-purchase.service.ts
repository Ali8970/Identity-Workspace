import { Service, inject } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { BroochError, clientError } from '../../../core/error/error.model';
import { GlobalErrorService } from '../../../core/error/global-error.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { PendingOperationView } from '../../../models/subscription.model';
import { CheckoutStore } from '../../onboarding/services/checkout.store';
import { OnboardingCompletion } from '../../onboarding/services/onboarding-completion.service';
import { SubscriptionPurchaseStart } from '../models/workspace-feature.model';
import { SubscriptionService } from './subscription.service';

/** Where a free purchase lands once it is active: the page says the subscription was updated. */
const UPDATED_LANDING = '/subscription?updated=1';

/**
 * Starts or resumes a purchase from the Subscription pages, on the same rails as onboarding:
 * the server decides free or paid from the response, a paid purchase goes to the card step,
 * and the breadcrumb marks the purchase as the Subscription page's so every payment screen
 * leads back here.
 */
@Service()
export class SubscriptionPurchase {
  private readonly subscriptions = inject(SubscriptionService);
  private readonly checkout = inject(CheckoutStore);
  private readonly completion = inject(OnboardingCompletion);
  private readonly globalErrors = inject(GlobalErrorService);
  private readonly language = inject(LanguageService);
  private readonly router = inject(Router);

  async start(packageId: string): Promise<SubscriptionPurchaseStart> {
    try {
      const result = await firstValueFrom(this.subscriptions.start(packageId));
      // Remembered first: a real operation exists from here on, and the 3DS return leg needs
      // its id and its flow even if this tab is replaced.
      this.checkout.selectPackage(packageId, 'subscription');
      this.checkout.openOperation(result.operationId, result.paymentConfiguration, 'subscription');

      if (!result.requiresPayment) {
        // Free: already active. `requiresReauthentication` is honoured inside `finish`.
        this.completion.finish(result, UPDATED_LANDING);
        return { kind: 'leaving' };
      }
      if (result.paymentConfiguration === null) {
        // A payment is required but nothing can take a card: a broken response, not a decline.
        this.globalErrors.show(
          clientError(
            'Checkout.ConfigurationMissing',
            this.language.labelOr(
              'onboarding.payment.configurationMissing',
              'This package needs a payment, but checkout could not be prepared. Nothing has been charged — please try again.',
            ),
          ),
        );
        return { kind: 'refused', code: 'Checkout.ConfigurationMissing' };
      }
      await this.router.navigate(['/subscription/payment'], {
        queryParams: { operationId: result.operationId },
      });
      return { kind: 'leaving' };
    } catch (error: unknown) {
      // The banner already has the message; the code lets the page re-read what changed.
      return { kind: 'refused', code: (error as BroochError | null)?.code ?? null };
    }
  }

  /** Back to a purchase already open — never a second POST for the same thing. */
  resume(pending: PendingOperationView): void {
    this.checkout.selectPackage(pending.targetPackageId, 'subscription');
    this.checkout.openOperation(pending.operationId, null, 'subscription');
    void this.router.navigate(
      [pending.isPayable ? '/subscription/payment' : '/onboarding/payment-processing'],
      { queryParams: { operationId: pending.operationId } },
    );
  }
}
