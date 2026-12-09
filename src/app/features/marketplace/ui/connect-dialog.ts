import { Component, Injector, afterNextRender, inject, input, output, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { SessionStore } from '../../../core/auth/session.store';
import { isHandledApiError } from '../../../core/error/error.model';
import { LanguageService } from '../../../core/i18n/language.service';
import { ConnectionState, Listing } from '../models/marketplace.model';
import { MarketplaceStore } from '../services/marketplace.store';
import { LocalizePipe } from './localize.pipe';
import { MarketplaceDialog, PRIMARY_BUTTON, SECONDARY_BUTTON } from './marketplace-dialog';

type Step = 'review' | 'consent' | 'result';
type Outcome = 'connected' | 'needsAttention' | 'denied';

/**
 * Connect a partner app: review what it will access, approve on the consent step, see the
 * result. In M3 the consent step is Brooch Identity's own page (OAuth code + PKCE) reached by a
 * full-page redirect; the demo draws the same content in place. Tokens never reach the browser.
 */
@Component({
  selector: 'app-connect-dialog',
  imports: [TranslatePipe, LocalizePipe, MarketplaceDialog],
  template: `
    <app-marketplace-dialog
      dataUi="marketplace-connect-dialog"
      [heading]="'marketplace.connect.title' | translate: { name: (listing().name | localize) }"
      [busy]="busy()"
      (closed)="closed.emit()"
    >
      @switch (step()) {
        @case ('review') {
          <h3 [id]="headingId" class="m-0 mb-2 text-[15px] font-bold text-text" tabindex="-1">
            {{ 'marketplace.connect.reviewHeading' | translate }}
          </h3>
          <p class="m-0 mb-3 text-[13px] leading-normal text-text-muted">
            {{
              (listing().integrationLevel === 'outbound'
                ? 'marketplace.connect.outboundLead'
                : 'marketplace.connect.apiLead'
              ) | translate: { provider: (listing().provider.name | localize) }
            }}
          </p>
          @if (listing().permissions.length > 0) {
            <ul class="m-0 mb-3 flex list-none flex-col gap-2 p-0">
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
          @if (listing().requirements.length > 0) {
            <p class="m-0 mb-1 text-[12px] font-semibold text-text-muted">
              {{ 'marketplace.details.requirements' | translate }}
            </p>
            <ul class="m-0 mb-3 ps-5 text-[13px] text-text">
              @for (requirement of listing().requirements; track $index) {
                <li>{{ requirement | localize }}</li>
              }
            </ul>
          }
          <p class="m-0 text-[12px] text-text-muted">
            {{ 'marketplace.connect.revoke' | translate }}
          </p>
        }
        @case ('consent') {
          <div
            class="rounded-xl border-[1.468px] border-border-button p-4"
            data-ui="marketplace-consent"
          >
            <p class="m-0 mb-1 text-[11px] font-bold tracking-wide text-text-muted uppercase">
              {{ 'marketplace.connect.consentEyebrow' | translate }}
            </p>
            <h3 [id]="headingId" class="m-0 mb-2 text-[15px] font-bold text-text" tabindex="-1">
              {{
                'marketplace.connect.consentHeading'
                  | translate
                    : { provider: (listing().provider.name | localize), company: company() }
              }}
            </h3>
            <ul class="m-0 mb-3 ps-5 text-[13px] text-text">
              @for (permission of listing().permissions; track permission.key) {
                <li>{{ permission.label | localize }}</li>
              } @empty {
                <li>{{ 'marketplace.connect.basicProfile' | translate }}</li>
              }
            </ul>
            <p class="m-0 text-[12px] text-text-muted">
              {{ 'marketplace.connect.consentNote' | translate }}
            </p>
          </div>
          @if (store.isDemo) {
            <p class="m-0 mt-3 rounded-lg bg-warning-bg px-3 py-2 text-[12px] text-warning-text">
              {{ 'marketplace.connect.demoConsent' | translate }}
            </p>
          }
        }
        @case ('result') {
          <div class="flex flex-col items-center gap-2 py-4 text-center" role="status">
            <h3 [id]="headingId" class="m-0 text-[16px] font-bold text-text" tabindex="-1">
              {{
                'marketplace.connect.result.' + outcome() + 'Title'
                  | translate: { name: (listing().name | localize) }
              }}
            </h3>
            <p class="m-0 max-w-[42ch] text-[13px] leading-normal text-text-muted">
              {{ 'marketplace.connect.result.' + outcome() + 'Body' | translate }}
            </p>
          </div>
        }
      }

      <div dialogFooter class="flex w-full flex-wrap items-center justify-between gap-2">
        @switch (step()) {
          @case ('review') {
            <button type="button" [class]="secondary" (click)="closed.emit()">
              {{ 'common.cancel' | translate }}
            </button>
            <button type="button" [class]="primary" (click)="go('consent')">
              {{ 'marketplace.connect.continue' | translate }}
            </button>
          }
          @case ('consent') {
            <button type="button" [class]="secondary" [disabled]="busy()" (click)="answer(false)">
              {{ 'marketplace.connect.deny' | translate }}
            </button>
            <button
              type="button"
              [class]="primary"
              [disabled]="busy()"
              [attr.aria-busy]="busy()"
              (click)="answer(true)"
            >
              {{ (busy() ? 'common.working' : 'marketplace.connect.allow') | translate }}
            </button>
          }
          @case ('result') {
            @if (outcome() === 'needsAttention') {
              <button type="button" [class]="secondary" (click)="closed.emit()">
                {{ 'common.close' | translate }}
              </button>
              <button type="button" [class]="primary" (click)="go('consent')">
                {{ 'marketplace.action.reconnect' | translate }}
              </button>
            } @else {
              <span></span>
              <button type="button" [class]="primary" (click)="done.emit(state())">
                {{ 'marketplace.subscribe.done' | translate }}
              </button>
            }
          }
        }
      </div>
    </app-marketplace-dialog>
  `,
})
export class ConnectDialog {
  protected readonly store = inject(MarketplaceStore);
  private readonly session = inject(SessionStore);
  private readonly language = inject(LanguageService);
  private readonly injector = inject(Injector);

  readonly listing = input.required<Listing>();

  readonly closed = output<void>();
  /** Finished; the connection state the listing ended in (`null` = never connected). */
  readonly done = output<ConnectionState | null>();

  protected readonly primary = PRIMARY_BUTTON;
  protected readonly secondary = SECONDARY_BUTTON;
  protected readonly headingId = 'marketplace-connect-step';

  protected readonly step = signal<Step>('review');
  protected readonly outcome = signal<Outcome>('connected');
  protected readonly state = signal<ConnectionState | null>(null);
  protected readonly busy = signal(false);

  protected company(): string {
    const tenant = this.session.currentTenant();
    return tenant ? this.language.pick(tenant.nameAr, tenant.nameEn) : '';
  }

  protected go(step: Step): void {
    this.step.set(step);
    afterNextRender(() => document.getElementById(this.headingId)?.focus(), {
      injector: this.injector,
    });
  }

  protected async answer(approved: boolean): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    try {
      const installation = await this.store.connect(this.listing().id, approved);
      const connection = installation?.connection ?? null;
      this.state.set(connection);
      this.outcome.set(
        !approved ? 'denied' : connection === 'needsAttention' ? 'needsAttention' : 'connected',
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
}
