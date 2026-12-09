import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { BroochError, clientError } from './error.model';
import { GlobalErrorService } from './global-error.service';

const SEAT_LIMIT = 'يسمح اشتراكك بـ 10 مستخدمين نشطين، وجميعهم مستخدمون.';

/**
 * A backend failure is the Brooch error toast in the workspace shell, and stays on the inline banner
 * of the sign-in cards.
 */
describe('GlobalErrorService', () => {
  let errors: GlobalErrorService;
  let toasts: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideTranslateService()],
    });
    errors = TestBed.inject(GlobalErrorService);
    toasts = TestBed.inject(ToastService);
  });
  afterEach(() => vi.useRealTimers());

  const shown = () => toasts.toasts().filter((toast) => !toast.leaving);

  it('raises an error toast with the server message when no inline banner is on screen', () => {
    errors.show(clientError('Subscription.SeatLimit', SEAT_LIMIT));

    expect(shown()).toEqual([
      expect.objectContaining({ tone: 'error', titleKey: 'errors.title', message: SEAT_LIMIT }),
    ]);
    expect(errors.error()?.message).toBe(SEAT_LIMIT);
  });

  it('leaves the failure to the inline banner while one is attached, and toasts again once it is gone', () => {
    const detach = errors.attachInlineHost();
    errors.show(clientError('Auth.InvalidCredentials', 'Wrong password'));
    expect(shown()).toHaveLength(0);
    expect(errors.error()?.message).toBe('Wrong password');

    detach();
    detach();
    errors.show(clientError('X', 'Later failure'));
    expect(shown()).toHaveLength(1);
  });

  it('takes the toast back when a page explains the failure in place', () => {
    errors.show(clientError('Membership.DuplicateForTenant', 'Already a member'));
    errors.clear();

    expect(shown()).toHaveLength(0);
    expect(errors.error()).toBeNull();
  });

  it('keeps the toast across a navigation, while the banner state is dropped', () => {
    errors.show(clientError('X', 'Failed'));
    errors.clearOnNavigation();

    expect(errors.error()).toBeNull();
    expect(shown()).toHaveLength(1);
  });

  it('keeps the error toast for its own time, past the banner state', () => {
    errors.show(clientError('X', 'Failed'));

    vi.advanceTimersByTime(6_000);
    expect(errors.error()).toBeNull();
    expect(shown()).toHaveLength(1);

    vi.advanceTimersByTime(2_100);
    expect(shown()).toHaveLength(0);
  });

  it('lists the field messages under the server message, once each', () => {
    const failure: BroochError = {
      ...clientError('Validation', 'Check the form'),
      fieldErrors: {
        email: [{ code: 'Email', message: 'Email is invalid' }],
        name: [{ code: 'Name', message: 'Check the form' }],
      },
    };
    errors.show(failure);

    expect(shown()[0].message).toBe('Check the form\nEmail is invalid');
  });

  it('replaces the previous failure toast instead of stacking a second', () => {
    errors.show(clientError('X', 'First'));
    errors.show(clientError('Y', 'Second'));

    expect(shown().map((toast) => toast.message)).toEqual(['Second']);
  });
});
