import { ApplicationRef, Service, computed, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { BroochError } from './error.model';

const AUTO_DISMISS_MS = 5_000;

/** The error toast's heading; the server's message is its body. */
const ERROR_TOAST_TITLE_KEY = 'errors.title';

/**
 * The one home of every backend failure. Where an inline banner is on screen (the sign-in and sign-up
 * cards, `app-global-error-banner`) the failure is drawn there; everywhere else — the workspace shell
 * and its dialogs — it is the Brooch error toast, the same as in CRM, Administration and Listing.
 */
@Service()
export class GlobalErrorService {
  private readonly appRef = inject(ApplicationRef);
  private readonly toasts = inject(ToastService);
  private readonly translate = inject(TranslateService);
  private readonly errorSignal = signal<BroochError | null>(null);
  private readonly retryAfterSignal = signal(0);
  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private dismissTimer: ReturnType<typeof setTimeout> | null = null;
  /** Inline banners on screen; while there is none, a failure becomes a toast. */
  private inlineHosts = 0;
  /** The toast the last failure raised, so a page that explains it in place can take it back. */
  private toastId: number | null = null;

  readonly error = this.errorSignal.asReadonly();
  readonly retryAfter = this.retryAfterSignal.asReadonly();

  readonly fieldErrorList = computed(() => {
    const failure = this.errorSignal();
    if (!failure?.fieldErrors) {
      return [] as { field: string; message: string }[];
    }
    return Object.entries(failure.fieldErrors).flatMap(([field, items]) =>
      items.map((item) => ({ field, message: item.message })),
    );
  });

  show(error: BroochError): void {
    this.errorSignal.set(error);
    this.startRetryCountdown(error.retryAfterSeconds);
    this.scheduleAutoDismiss();
    if (this.inlineHosts === 0) {
      this.raiseToast(error);
    }
    this.notifyViews();
  }

  /** The failure is handled (or explained in place): drops the banner and takes back its toast. */
  clear(): void {
    this.dismissToast();
    this.reset();
  }

  dismiss(): void {
    this.clear();
  }

  /**
   * Leaving a page drops a stale banner, but a toast stays for its own time: it is mounted above the
   * router so that it survives the navigation the failure caused.
   */
  clearOnNavigation(): void {
    this.reset();
  }

  /** An inline banner came on screen; returns the call that removes it again. */
  attachInlineHost(): () => void {
    this.inlineHosts++;
    let attached = true;
    return () => {
      if (attached) {
        attached = false;
        this.inlineHosts--;
      }
    };
  }

  private raiseToast(error: BroochError): void {
    this.dismissToast();
    this.toastId = this.toasts.show({
      tone: 'error',
      titleKey: ERROR_TOAST_TITLE_KEY,
      message: this.toastMessage(error),
      onClose: () => (this.toastId = null),
    });
  }

  /** The server's message, then each field's, then when to try again — the banner's content, on lines. */
  private toastMessage(error: BroochError): string {
    const fields = Object.values(error.fieldErrors ?? {}).flatMap((items) =>
      items.map((item) => item.message),
    );
    const lines = [error.message, ...fields.filter((message) => message !== error.message)];
    if (error.retryAfterSeconds && error.retryAfterSeconds > 0) {
      lines.push(this.translate.instant('errors.retryIn', { seconds: error.retryAfterSeconds }));
    }
    return lines.filter(Boolean).join('\n');
  }

  private dismissToast(): void {
    if (this.toastId !== null) {
      const id = this.toastId;
      this.toastId = null;
      this.toasts.dismiss(id);
    }
  }

  private reset(): void {
    this.stopAutoDismiss();
    this.stopRetryCountdown();
    this.errorSignal.set(null);
    this.retryAfterSignal.set(0);
    this.notifyViews();
  }

  private scheduleAutoDismiss(): void {
    this.stopAutoDismiss();
    // Times the banner only; a toast keeps its own (longer) time.
    this.dismissTimer = setTimeout(() => {
      this.dismissTimer = null;
      this.reset();
    }, AUTO_DISMISS_MS);
  }

  private stopAutoDismiss(): void {
    if (this.dismissTimer) {
      clearTimeout(this.dismissTimer);
      this.dismissTimer = null;
    }
  }

  private startRetryCountdown(seconds: number | null): void {
    this.stopRetryCountdown();
    if (!seconds || seconds <= 0) {
      this.retryAfterSignal.set(0);
      return;
    }
    this.retryAfterSignal.set(seconds);
    this.countdownTimer = setInterval(() => {
      const next = this.retryAfterSignal() - 1;
      if (next <= 0) {
        this.stopRetryCountdown();
        this.retryAfterSignal.set(0);
        this.notifyViews();
        return;
      }
      this.retryAfterSignal.set(next);
      this.notifyViews();
    }, 1000);
  }

  private stopRetryCountdown(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  /** HTTP interceptors emit on RxJS schedulers — tick so zoneless views update. */
  private notifyViews(): void {
    this.appRef.tick();
  }
}
