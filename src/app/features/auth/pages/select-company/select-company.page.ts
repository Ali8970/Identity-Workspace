import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { AuthFlowStore } from '../../../../core/auth/auth-flow.store';
import { SsoHandshakeService } from '../../../../core/auth/sso-handshake.service';
import { isNavigableRedirect } from '../../../../core/error/error.model';
import { LanguageService } from '../../../../core/i18n/language.service';
import { AuthLayout } from '../../../../shared/ui/auth-layout/auth-layout';
import { BusyOverlay } from '../../../../shared/ui/busy-overlay/busy-overlay';
import { SelectCompanyService } from '../../services/select-company.service';

@Component({
  selector: 'app-select-company-page',
  imports: [TranslatePipe, AuthLayout, BusyOverlay],
  host: {
    class: 'auth-page-host auth-page-host--wide',
    '(window:pageshow)': 'onPageShow()',
    '(window:focus)': 'onPageShow()',
  },
  template: `
    <app-auth-layout>
      <header class="auth-form__head">
        <h1 class="auth-form__title" id="main-content-header" tabindex="-1">
          {{ 'auth.selectCompany.title' | translate }}
        </h1>
        <p class="auth-form__lead">{{ 'auth.selectCompany.subtitle' | translate }}</p>
      </header>

      @if (flow.intentId()) {
        <div class="auth-status auth-status--info" role="status">
          <span class="auth-status__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 10v6M12 7h.01" />
            </svg>
          </span>
          <span class="auth-status__body">{{ 'auth.selectCompany.intentBanner' | translate }}</span>
        </div>
      }

      @if (companies().length === 0) {
        <div class="auth-success">
          <div class="auth-success__icon auth-success__icon--info" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
              <path d="M4 21V8l8-4 8 4v13" />
              <path d="M9 21V12h6v9" />
            </svg>
          </div>
          <p class="auth-success__message">{{ 'auth.selectCompany.emptyList' | translate }}</p>
          <button
            class="btn-primary auth-form__submit inline-flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border-0 px-4 text-[13px] font-semibold text-on-primary disabled:cursor-not-allowed disabled:opacity-50"
            type="button"
            [disabled]="busy()"
            (click)="backToSignIn()"
          >
            {{ 'common.backToLogin' | translate }}
          </button>
        </div>
      } @else {
        <p class="auth-form__section-lead">{{ 'auth.selectCompany.chooseHint' | translate }}</p>

        <div class="auth-company-list" role="list">
          @for (company of companies(); track company.tenantMembershipId) {
            <button
              type="button"
              class="auth-company-card"
              role="listitem"
              [class.auth-company-card--busy]="selectingId() === company.tenantMembershipId"
              [disabled]="busy()"
              (click)="choose(company.tenantMembershipId)"
            >
              <span class="auth-company-card__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                  <path d="M4 21V8l8-4 8 4v13" />
                  <path d="M9 21V12h6v9" />
                </svg>
              </span>

              <span class="auth-company-card__body">
                <strong class="auth-company-card__name">
                  {{ language.pick(company.companyNameAr, company.companyNameEn) }}
                </strong>
                <span class="auth-company-card__badges">
                  @if (company.isOwner) {
                    <span class="auth-company-card__badge auth-company-card__badge--owner">
                      {{ 'auth.selectCompany.ownerBadge' | translate }}
                    </span>
                  }
                  @if (company.hasActiveSubscription) {
                    <span class="auth-company-card__badge auth-company-card__badge--active">
                      {{ 'auth.selectCompany.subscriptionBadge' | translate }}
                    </span>
                  }
                  @if (company.status) {
                    <span class="auth-company-card__badge">{{ statusLabel(company.status) }}</span>
                  }
                </span>
              </span>

              @if (selectingId() === company.tenantMembershipId) {
                <span class="auth-company-card__spinner" aria-hidden="true"></span>
              } @else {
                <span class="auth-company-card__chevron" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                    <path d="m9 6 6 6-6 6" />
                  </svg>
                </span>
              }
            </button>
          }
        </div>
      }

      <p class="auth-form__register">
        <button class="auth-form__link" type="button" [disabled]="busy()" (click)="backToSignIn()">
          {{ 'common.backToLogin' | translate }}
        </button>
      </p>
    </app-auth-layout>

    @if (redirecting()) {
      <app-busy-overlay messageKey="auth.selectCompany.redirecting" />
    }
  `,
})
export class SelectCompanyPage {
  private readonly selectCompanyService = inject(SelectCompanyService);
  private readonly sso = inject(SsoHandshakeService);
  private readonly router = inject(Router);
  protected readonly language = inject(LanguageService);

  /** The company's status in the page language; a status the app does not know yet shows as sent. */
  protected statusLabel(status: string): string {
    return this.language.labelOr(`auth.selectCompany.status.${status}`, status);
  }
  /** Injected directly rather than reached through SelectCompanyService. */
  protected readonly flow = inject(AuthFlowStore);

  /**
   * Login-response list, falling back to GET /me/companies after a reload. Both are
   * already resolved before this route activates, so there is no loading state to show.
   */
  protected readonly companies = this.selectCompanyService.companies;
  protected readonly busy = signal(false);
  protected readonly selectingId = signal<string | null>(null);
  protected readonly redirecting = signal(false);

  protected onPageShow(): void {
    this.redirecting.set(false);
    this.busy.set(false);
    this.selectingId.set(null);
  }

  /**
   * Leaving the picker means abandoning the sign-in, so the Selection session is ended before
   * navigating. A plain link to `/login` would be bounced right back here by `guestGuard`.
   *
   * A failed logout still lands on `/login`: the local session is dropped either way, and
   * stranding the user on a picker they asked to leave is the worse outcome.
   */
  protected async backToSignIn(): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    try {
      await firstValueFrom(this.selectCompanyService.signOut());
    } catch {
      this.selectCompanyService.markSignedOut();
    } finally {
      this.selectCompanyService.clearFlow();
      await this.router.navigate(['/login'], { replaceUrl: true });
      this.busy.set(false);
    }
  }

  protected async choose(tenantMembershipId: string): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.selectingId.set(tenantMembershipId);
    try {
      const response = await firstValueFrom(
        this.selectCompanyService.selectCompany(tenantMembershipId),
      );
      if (isNavigableRedirect(response.redirectUrl)) {
        this.redirecting.set(true);
        this.selectCompanyService.clearFlow();
        this.sso.navigate(response.redirectUrl);
        return;
      }
      this.selectCompanyService.clearFlow();
      await firstValueFrom(this.selectCompanyService.refreshSession());
      await this.router.navigate(['/'], { replaceUrl: true });
    } finally {
      this.busy.set(false);
      this.selectingId.set(null);
    }
  }
}
