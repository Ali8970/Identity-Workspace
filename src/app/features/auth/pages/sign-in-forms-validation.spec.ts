import { Type, provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { normalizeError } from '../../../core/error/normalize-error';
import { SessionStore } from '../../../core/auth/session.store';
import { SsoHandshakeService } from '../../../core/auth/sso-handshake.service';
import { LoginService } from '../services/login.service';
import { PasswordService } from '../services/password.service';
import { RegisterService } from '../services/register.service';
import { ForgotPasswordPage } from './forgot-password/forgot-password.page';
import { LoginPage } from './login/login.page';
import { RegisterPage } from './register/register.page';
import { ResetPasswordPage } from './reset-password/reset-password.page';
import { SetPasswordPage } from './set-password/set-password.page';

/**
 * ACC-001 (#3105): on every sign-in form an empty submit must be possible and must explain
 * itself — a message under each wrong field, the cursor on the first one, nothing sent.
 */
interface NodeEvents {
  on(event: string, listener: (reason: unknown) => void): void;
  off(event: string, listener: (reason: unknown) => void): void;
}

describe('Sign-in forms — submitting with empty fields', () => {
  const sent = vi.fn();
  let signInResult = () => of({}) as ReturnType<typeof of>;

  function setup(): void {
    sent.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideTranslateService({ lang: 'en', fallbackLang: 'en' }),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: of(convertToParamMap({ userId: 'u-1', code: 'c-1', token: 't-1' })),
            snapshot: {
              queryParamMap: convertToParamMap({ userId: 'u-1', code: 'c-1', token: 't-1' }),
            },
          },
        },
        {
          provide: LoginService,
          useValue: {
            readQueryState: () => ({
              intentId: null,
              returnUrl: null,
              selectionRestartRequired: false,
              justOnboarded: false,
              justActivated: false,
              email: null,
            }),
            signIn: (...args: unknown[]) => (sent(...args), signInResult()),
            refreshSession: () => of(undefined),
            clearFlow: () => undefined,
            clearIntent: () => undefined,
            scrubIntentFromUrl: () => undefined,
          },
        },
        { provide: SessionStore, useValue: { isAuthenticated: () => false } },
        { provide: SsoHandshakeService, useValue: { navigate: () => undefined } },
        {
          provide: RegisterService,
          useValue: { register: (...a: unknown[]) => (sent(...a), of({})) },
        },
        {
          provide: PasswordService,
          useValue: {
            requestForgotPassword: (...a: unknown[]) => (sent(...a), of(undefined)),
            completeReset: (...a: unknown[]) => (sent(...a), of(undefined)),
            setPassword: (...a: unknown[]) => (sent(...a), of(undefined)),
            clearAuthFlow: () => undefined,
          },
        },
      ],
    });
  }

  const forms: [string, Type<unknown>, string][] = [
    ['Sign in', LoginPage, 'login-email'],
    ['Register a company', RegisterPage, 'register-email'],
    ['Forgot password', ForgotPasswordPage, 'forgot-email'],
    ['Reset password', ResetPasswordPage, 'reset-password'],
    ['Set password', SetPasswordPage, 'set-password'],
  ];

  for (const [name, page, firstField] of forms) {
    it(`${name}: the button works, every empty field explains itself, nothing is sent`, async () => {
      setup();
      const fixture: ComponentFixture<unknown> = TestBed.createComponent(page);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      const button = root.querySelector('form button[type=submit]') as HTMLButtonElement;

      expect(button.disabled).toBe(false);
      expect(root.querySelectorAll('.auth-field__error').length).toBe(0);

      button.click();
      await fixture.whenStable();

      expect(root.querySelectorAll('.auth-field__error').length).toBeGreaterThan(0);
      expect(root.querySelector(`#${firstField}`)?.classList).toContain(
        'auth-field__input--invalid',
      );
      expect(document.activeElement?.id).toBe(firstField);
      expect(sent).not.toHaveBeenCalled();
      fixture.destroy();
      TestBed.resetTestingModule();
    });
  }

  /** ACC-006 (#3110): a weak password is explained under the field, before anything is sent. */
  for (const [name, page, field] of [
    ['Set password', SetPasswordPage, 'set-password'],
    ['Reset password', ResetPasswordPage, 'reset-password'],
  ] as [string, Type<unknown>, string][]) {
    it(`${name}: shows the password rules and names the broken one under the field`, async () => {
      setup();
      const fixture: ComponentFixture<unknown> = TestBed.createComponent(page);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      expect(root.textContent).toContain('auth.');
      const type = (id: string, value: string) => {
        const input = root.querySelector(`#${id}`) as HTMLInputElement;
        input.value = value;
        input.dispatchEvent(new Event('input'));
      };
      type(field, 'abc');
      type(field === 'set-password' ? 'set-confirm' : 'reset-confirm', 'abc');
      (root.querySelector('form button[type=submit]') as HTMLButtonElement).click();
      await fixture.whenStable();

      expect(root.querySelector(`#${field}-error`)?.textContent).toContain(
        'auth.passwordRules.tooShort',
      );
      expect(document.activeElement?.id).toBe(field);
      expect(sent).not.toHaveBeenCalled();
      fixture.destroy();
      TestBed.resetTestingModule();
    });
  }

  /** ACC-003 (#3107): a refused sign-in is shown on the banner and leaves no unhandled error. */
  it('a refused sign-in does not leave an unhandled error behind', async () => {
    setup();
    const refused = normalizeError(
      new HttpErrorResponse({ status: 401, error: { code: 'Identity.InvalidCredentials' } }),
    );
    signInResult = () => throwError(() => refused) as unknown as ReturnType<typeof of>;
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandled.push(reason);
    // Vitest runs on Node: an escaped promise rejection is reported there.
    const node = (globalThis as unknown as { process: NodeEvents }).process;
    node.on('unhandledRejection', onUnhandled);
    try {
      const fixture: ComponentFixture<unknown> = TestBed.createComponent(LoginPage);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      for (const [id, value] of [
        ['login-email', 'owner@example.com'],
        ['login-password', 'Wrong#Pass1'],
      ]) {
        const input = root.querySelector(`#${id}`) as HTMLInputElement;
        input.value = value;
        input.dispatchEvent(new Event('input'));
      }
      (root.querySelector('form button[type=submit]') as HTMLButtonElement).click();
      await fixture.whenStable();
      await new Promise((resolve) => setTimeout(resolve, 20));

      expect(sent).toHaveBeenCalledTimes(1);
      expect(unhandled).toEqual([]);
      expect((root.querySelector('form button[type=submit]') as HTMLButtonElement).disabled).toBe(
        false,
      );
      fixture.destroy();
    } finally {
      node.off('unhandledRejection', onUnhandled);
      signInResult = () => of({}) as ReturnType<typeof of>;
      TestBed.resetTestingModule();
    }
  });
});
