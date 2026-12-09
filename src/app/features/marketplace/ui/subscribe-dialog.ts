import {
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { isHandledApiError } from '../../../core/error/error.model';
import { LanguageService } from '../../../core/i18n/language.service';
import { formatMoney } from '../../../shared/utils/format-money';
import { BillingPeriod, Installation, Listing, PurchaseResult } from '../models/marketplace.model';
import { annualSavingPercent, defaultPlanId } from '../models/marketplace-state';
import { MarketplaceStore } from '../services/marketplace.store';
import { LocalizePipe } from './localize.pipe';
import { MarketplaceDialog, PRIMARY_BUTTON, SECONDARY_BUTTON } from './marketplace-dialog';

type Step = 'plan' | 'terms' | 'payment' | 'result';

/**
 * Subscribe in at most three steps — plan, permissions & terms, payment — then the result.
 *
 * Prices are the catalogue's and shown only. In the demo the payment step charges nothing; in
 * M1 it hands over to the existing Moyasar checkout, so no card form ever lives here.
 */
@Component({
  selector: 'app-subscribe-dialog',
  imports: [TranslatePipe, RouterLink, LocalizePipe, MarketplaceDialog],
  template: `
    <app-marketplace-dialog
      dataUi="marketplace-subscribe-dialog"
      [heading]="'marketplace.subscribe.title' | translate: { name: (listing().name | localize) }"
      [lead]="
        step() === 'result'
          ? undefined
          : ('marketplace.subscribe.stepOf' | translate: { step: stepNumber(), total: 3 })
      "
      [busy]="busy()"
      (closed)="closed.emit()"
    >
      @switch (step()) {
        @case ('plan') {
          <h3 [id]="headingId" class="m-0 mb-3 text-[15px] font-bold text-text" tabindex="-1">
            {{ 'marketplace.subscribe.planHeading' | translate }}
          </h3>
          @if (hasAnnual()) {
            <div
              class="mb-4 inline-flex rounded-lg border-[1.468px] border-border-button bg-surface p-1"
              role="group"
              [attr.aria-label]="'marketplace.subscribe.period' | translate"
            >
              @for (option of periods; track option) {
                <button
                  type="button"
                  [class]="periodClass(option)"
                  [attr.aria-pressed]="period() === option"
                  (click)="period.set(option)"
                >
                  {{ 'marketplace.subscribe.' + option | translate }}
                </button>
              }
            </div>
          }
          <div class="flex flex-col gap-2.5" role="radiogroup" [attr.aria-labelledby]="headingId">
            @for (plan of listing().plans; track plan.id) {
              <label [class]="planClass(plan.id)">
                <input
                  type="radio"
                  class="mt-1"
                  name="marketplace-plan"
                  [value]="plan.id"
                  [checked]="planId() === plan.id"
                  (change)="planId.set(plan.id)"
                />
                <span class="flex min-w-0 flex-1 flex-col gap-1">
                  <span class="flex flex-wrap items-center gap-2">
                    <span class="text-[14px] font-bold text-text">{{ plan.name | localize }}</span>
                    @if (plan.recommended) {
                      <span
                        class="rounded-full bg-info-bg px-2 text-[11px] font-semibold text-info-text"
                      >
                        {{ 'marketplace.subscribe.recommended' | translate }}
                      </span>
                    }
                  </span>
                  <span class="text-[13px] text-text">{{ planPrice(plan.id) }}</span>
                  @if (plan.trialDays) {
                    <span class="text-[12px] text-info">
                      {{ 'marketplace.price.trial' | translate: { days: plan.trialDays } }}
                    </span>
                  }
                  <span class="text-[12px] text-text-muted">
                    @for (highlight of plan.highlights; track $index; let last = $last) {
                      {{ highlight | localize }}
                      @if (!last) {
                        ·
                      }
                    }
                  </span>
                </span>
              </label>
            }
          </div>
        }
        @case ('terms') {
          <h3 [id]="headingId" class="m-0 mb-3 text-[15px] font-bold text-text" tabindex="-1">
            {{ 'marketplace.subscribe.termsHeading' | translate }}
          </h3>
          @if (listing().permissions.length > 0) {
            <p class="m-0 mb-2 text-[13px] text-text-muted">
              {{
                'marketplace.subscribe.permissionsLead'
                  | translate: { provider: (listing().provider.name | localize) }
              }}
            </p>
            <ul class="m-0 mb-4 flex list-none flex-col gap-2 p-0">
              @for (permission of listing().permissions; track permission.key) {
                <li class="rounded-lg bg-surface-muted px-3 py-2 text-[13px]">
                  <span class="block font-semibold text-text">{{
                    permission.label | localize
                  }}</span>
                  <span class="block text-text-muted">{{ permission.purpose | localize }}</span>
                </li>
              }
            </ul>
          }
          <p
            class="m-0 mb-4 rounded-lg border-[1.468px] border-border-subtle px-3 py-2.5 text-[13px] leading-normal text-text"
          >
            {{ nextNote() }}
          </p>
          <label class="flex cursor-pointer items-start gap-2.5 text-[13px] text-text">
            <input
              type="checkbox"
              class="mt-0.5"
              [checked]="accepted()"
              (change)="accepted.set($any($event.target).checked)"
            />
            <span>{{ 'marketplace.subscribe.accept' | translate }}</span>
          </label>
        }
        @case ('payment') {
          <h3 [id]="headingId" class="m-0 mb-3 text-[15px] font-bold text-text" tabindex="-1">
            {{
              (isTrial()
                ? 'marketplace.subscribe.confirmHeading'
                : 'marketplace.subscribe.paymentHeading'
              ) | translate
            }}
          </h3>
          <dl class="m-0 mb-4 grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-[13px]">
            <dt class="text-text-muted">{{ 'marketplace.subscribe.plan' | translate }}</dt>
            <dd class="m-0 font-semibold text-text">{{ selectedPlan()?.name | localize }}</dd>
            <dt class="text-text-muted">{{ 'marketplace.subscribe.billing' | translate }}</dt>
            <dd class="m-0 font-semibold text-text">
              {{ 'marketplace.subscribe.' + period() | translate }}
            </dd>
            <dt class="text-text-muted">
              {{
                (isTrial() ? 'marketplace.subscribe.dueToday' : 'marketplace.subscribe.total')
                  | translate
              }}
            </dt>
            <dd class="m-0 font-bold text-text" data-ui="marketplace-total">
              {{ isTrial() ? zeroPrice() : selectedPrice() }}
            </dd>
          </dl>
          <p class="m-0 text-[12px] text-text-muted">
            {{ 'marketplace.subscribe.vat' | translate }}
          </p>
          @if (store.isDemo) {
            <p class="m-0 mt-3 rounded-lg bg-warning-bg px-3 py-2 text-[12px] text-warning-text">
              {{ 'marketplace.subscribe.demoPayment' | translate }}
            </p>
          }
        }
        @case ('result') {
          <div class="flex flex-col items-center gap-2 py-4 text-center" role="status">
            <h3 [id]="headingId" class="m-0 text-[16px] font-bold text-text" tabindex="-1">
              @switch (result()?.outcome) {
                @case ('success') {
                  {{
                    (result()?.installation?.status === 'trial'
                      ? 'marketplace.subscribe.trialStarted'
                      : 'marketplace.subscribe.success'
                    ) | translate: { name: (listing().name | localize) }
                  }}
                }
                @case ('pending') {
                  {{ 'marketplace.subscribe.pending' | translate }}
                }
                @default {
                  {{ 'marketplace.subscribe.failed' | translate }}
                }
              }
            </h3>
            <p class="m-0 max-w-[42ch] text-[13px] leading-normal text-text-muted">
              @switch (result()?.outcome) {
                @case ('success') {
                  {{
                    (needsConnection()
                      ? 'marketplace.subscribe.successConnect'
                      : 'marketplace.subscribe.successBody'
                    ) | translate
                  }}
                }
                @case ('pending') {
                  {{ 'marketplace.subscribe.pendingBody' | translate }}
                }
                @default {
                  {{ 'marketplace.subscribe.failedBody' | translate }}
                }
              }
            </p>
          </div>
        }
      }

      <div dialogFooter class="flex w-full flex-wrap items-center justify-between gap-2">
        @switch (step()) {
          @case ('plan') {
            <button type="button" [class]="secondary" (click)="closed.emit()">
              {{ 'common.cancel' | translate }}
            </button>
            <button type="button" [class]="primary" [disabled]="!planId()" (click)="go('terms')">
              {{ 'marketplace.subscribe.next' | translate }}
            </button>
          }
          @case ('terms') {
            <button type="button" [class]="secondary" (click)="go('plan')">
              {{ 'marketplace.subscribe.back' | translate }}
            </button>
            <button
              type="button"
              [class]="primary"
              [disabled]="!accepted()"
              (click)="go('payment')"
            >
              {{ 'marketplace.subscribe.next' | translate }}
            </button>
          }
          @case ('payment') {
            <button type="button" [class]="secondary" [disabled]="busy()" (click)="go('terms')">
              {{ 'marketplace.subscribe.back' | translate }}
            </button>
            <button
              type="button"
              [class]="primary"
              [disabled]="busy()"
              [attr.aria-busy]="busy()"
              (click)="pay()"
            >
              @if (busy()) {
                {{ 'common.working' | translate }}
              } @else if (isTrial()) {
                {{ 'marketplace.subscribe.startTrial' | translate }}
              } @else {
                {{ 'marketplace.subscribe.pay' | translate: { price: selectedPrice() } }}
              }
            </button>
          }
          @case ('result') {
            @switch (result()?.outcome) {
              @case ('success') {
                <a routerLink="/marketplace/installed" [class]="secondary" (click)="closed.emit()">
                  {{ 'marketplace.subscribe.goInstalled' | translate }}
                </a>
                <button type="button" [class]="primary" (click)="finish()">
                  {{
                    (needsConnection()
                      ? 'marketplace.action.connect'
                      : 'marketplace.subscribe.done'
                    ) | translate
                  }}
                </button>
              }
              @case ('pending') {
                <button type="button" [class]="secondary" (click)="closed.emit()">
                  {{ 'common.close' | translate }}
                </button>
                <button
                  type="button"
                  [class]="primary"
                  [disabled]="busy()"
                  [attr.aria-busy]="busy()"
                  (click)="checkAgain()"
                >
                  {{ (busy() ? 'common.working' : 'marketplace.subscribe.checkAgain') | translate }}
                </button>
              }
              @default {
                <button type="button" [class]="secondary" (click)="closed.emit()">
                  {{ 'common.cancel' | translate }}
                </button>
                <button type="button" [class]="primary" (click)="go('payment')">
                  {{ 'common.retry' | translate }}
                </button>
              }
            }
          }
        }
      </div>
    </app-marketplace-dialog>
  `,
})
export class SubscribeDialog {
  protected readonly store = inject(MarketplaceStore);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  private readonly injector = inject(Injector);

  readonly listing = input.required<Listing>();
  /** An installation whose payment is still being confirmed: open straight on the result. */
  readonly pendingInstallation = input<Installation | null>(null);

  readonly closed = output<void>();
  /** Subscribed; `connect` is true when the owner chose to connect it next. */
  readonly completed = output<{ connect: boolean }>();

  protected readonly primary = PRIMARY_BUTTON;
  protected readonly secondary = SECONDARY_BUTTON;
  protected readonly periods: readonly BillingPeriod[] = ['monthly', 'annual'];
  protected readonly headingId = 'marketplace-subscribe-step';

  protected readonly step = linkedSignal<Step>(() =>
    this.pendingInstallation() ? 'result' : 'plan',
  );
  protected readonly planId = linkedSignal(() => defaultPlanId(this.listing()));
  protected readonly period = signal<BillingPeriod>('monthly');
  protected readonly accepted = signal(false);
  protected readonly busy = signal(false);
  protected readonly result = linkedSignal<PurchaseResult | null>(() => {
    const pending = this.pendingInstallation();
    return pending ? { outcome: 'pending', installation: pending } : null;
  });

  protected readonly stepNumber = computed(
    () => ({ plan: 1, terms: 2, payment: 3, result: 3 })[this.step()],
  );
  protected readonly selectedPlan = computed(
    () => this.listing().plans.find((plan) => plan.id === this.planId()) ?? null,
  );
  protected readonly hasAnnual = computed(() =>
    this.listing().plans.some((p) => p.annualPrice !== null),
  );
  protected readonly isTrial = computed(() => (this.selectedPlan()?.trialDays ?? 0) > 0);
  protected readonly selectedPrice = computed(() => {
    const plan = this.selectedPlan();
    if (!plan) {
      return '';
    }
    const amount = this.period() === 'annual' ? plan.annualPrice : plan.monthlyPrice;
    return amount === null ? '' : this.money(amount);
  });
  protected readonly zeroPrice = computed(() => this.money(0));
  protected readonly needsConnection = computed(
    () => this.result()?.installation?.connection === 'notConnected',
  );

  /** "What happens next" — always said before anything is confirmed. */
  protected readonly nextNote = computed(() => {
    const plan = this.selectedPlan();
    const price = this.selectedPrice();
    const key =
      this.period() === 'annual'
        ? 'marketplace.subscribe.perYear'
        : 'marketplace.subscribe.perMonth';
    const recurring = this.translate.instant(key, { price });
    return plan?.trialDays
      ? this.translate.instant('marketplace.subscribe.nextTrial', {
          days: plan.trialDays,
          recurring,
        })
      : this.translate.instant('marketplace.subscribe.nextPaid', { recurring });
  });

  protected periodClass(option: BillingPeriod): string {
    const base = 'h-8 cursor-pointer rounded-md border-0 px-3.5 text-[13px] font-semibold';
    return this.period() === option
      ? `${base} bg-primary-light text-info`
      : `${base} bg-transparent text-text-muted`;
  }

  protected planClass(planId: string): string {
    const base = 'flex cursor-pointer items-start gap-3 rounded-xl border-[1.468px] p-4';
    return this.planId() === planId
      ? `${base} border-primary bg-primary-light/40`
      : `${base} border-border-button bg-surface`;
  }

  protected planPrice(planId: string): string {
    const plan = this.listing().plans.find((p) => p.id === planId);
    if (!plan) {
      return '';
    }
    const annual = this.period() === 'annual';
    const amount = annual ? plan.annualPrice : plan.monthlyPrice;
    if (amount === null) {
      return '';
    }
    const key = annual ? 'marketplace.subscribe.perYear' : 'marketplace.subscribe.perMonth';
    const label = this.translate.instant(key, { price: this.money(amount) });
    const saving = annual ? annualSavingPercent(plan.monthlyPrice, plan.annualPrice) : 0;
    return saving > 0
      ? `${label} · ${this.translate.instant('marketplace.subscribe.save', { percent: saving })}`
      : label;
  }

  protected go(step: Step): void {
    this.step.set(step);
    this.focusHeading();
  }

  protected async pay(): Promise<void> {
    const planId = this.planId();
    if (!planId || this.busy()) {
      return;
    }
    this.busy.set(true);
    try {
      this.result.set(
        await this.store.subscribe({ listingId: this.listing().id, planId, period: this.period() }),
      );
      this.go('result');
    } catch (error: unknown) {
      if (!isHandledApiError(error)) {
        throw error;
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected async checkAgain(): Promise<void> {
    const installation = this.result()?.installation;
    if (!installation || this.busy()) {
      return;
    }
    this.busy.set(true);
    try {
      this.result.set(await this.store.checkPayment(installation.id));
      this.focusHeading();
    } catch (error: unknown) {
      if (!isHandledApiError(error)) {
        throw error;
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected finish(): void {
    this.completed.emit({ connect: this.needsConnection() });
  }

  private money(amount: number): string {
    return formatMoney(amount, this.listing().currency, this.language.current());
  }

  private focusHeading(): void {
    afterNextRender(() => document.getElementById(this.headingId)?.focus(), {
      injector: this.injector,
    });
  }
}
