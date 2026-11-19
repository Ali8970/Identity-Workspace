import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ToastService } from './toast.service';

const TOAST = { titleKey: 'title', messageKey: 'body' };

/** A toast is a moment: it leaves on its own after four seconds (a success; 6s a warning, 8s an error) — unless it is being read. */
describe('ToastService', () => {
  let toasts: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    toasts = TestBed.inject(ToastService);
  });
  afterEach(() => vi.useRealTimers());

  const visible = (): number => toasts.toasts().filter((toast) => !toast.leaving).length;

  it('starts leaving after four seconds and is gone once its exit has played', () => {
    toasts.show(TOAST);

    vi.advanceTimersByTime(3_900);
    expect(visible()).toBe(1);

    vi.advanceTimersByTime(200);
    expect(visible()).toBe(0);
    vi.advanceTimersByTime(300);
    expect(toasts.toasts()).toHaveLength(0);
  });

  it('holds a toast while it is hovered or focused, then finishes the countdown', () => {
    const id = toasts.show(TOAST);

    vi.advanceTimersByTime(3_000);
    toasts.pause(id);
    vi.advanceTimersByTime(60_000);
    expect(visible()).toBe(1);

    toasts.resume(id);
    vi.advanceTimersByTime(900);
    expect(visible()).toBe(1);
    vi.advanceTimersByTime(200);
    expect(visible()).toBe(0);
  });

  it('reports the close only once the toast has gone, not when it is shown', () => {
    const onClose = vi.fn();
    toasts.show({ ...TOAST, onClose });

    vi.advanceTimersByTime(3_900);
    expect(onClose).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not stack a second identical toast while one is on screen', () => {
    const first = toasts.show(TOAST);
    const second = toasts.show(TOAST);

    expect(second).toBe(first);
    expect(visible()).toBe(1);
  });

  it('closes a toast when asked, without waiting for the countdown', () => {
    const id = toasts.show(TOAST);

    toasts.dismiss(id);
    expect(visible()).toBe(0);
    vi.advanceTimersByTime(300);
    expect(toasts.toasts()).toHaveLength(0);
  });

  it('stays longer for a warning and longer still for an error', () => {
    toasts.show({ ...TOAST, tone: 'warning', titleKey: 'warning' });
    toasts.show({ ...TOAST, tone: 'error', titleKey: 'error' });
    vi.advanceTimersByTime(5_900);
    expect(visible()).toBe(2);
    vi.advanceTimersByTime(200);
    expect(visible()).toBe(1);
    vi.advanceTimersByTime(2_000);
    expect(visible()).toBe(0);
  });

  it('keeps at most three toasts, sending the oldest away', () => {
    for (const titleKey of ['one', 'two', 'three', 'four']) {
      toasts.show({ ...TOAST, titleKey });
    }
    expect(
      toasts
        .toasts()
        .filter((toast) => !toast.leaving)
        .map((toast) => toast.titleKey),
    ).toEqual(['two', 'three', 'four']);
  });
});
