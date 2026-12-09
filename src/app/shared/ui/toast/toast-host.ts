import { Component, computed, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../../core/i18n/language.service';
import { ToastService } from './toast.service';

/**
 * The Brooch toast, the same in CRM, Administration, Identity and Listing: top end 16px from the top of the
 * screen (across the screen on a phone), newest on top, at most three, a bar and icon in the tone's
 * colour, and a time bar that stops while the toast is hovered or focused. Mounted once, in `App`,
 * so a toast survives the navigation that raised it.
 *
 * The region is always in the DOM — a live region added together with its content is often
 * not announced.
 */
@Component({
  selector: 'app-toast-host',
  imports: [TranslatePipe],
  host: {
    class:
      'pointer-events-none fixed end-7 top-4 z-[300] flex w-90 flex-col wrap-anywhere max-sm:inset-x-3 max-sm:top-3 max-sm:w-auto',
    role: 'region',
    'aria-live': 'polite',
    '[attr.aria-label]': 'regionLabel()',
  },
  template: `
    @for (toast of newestFirst(); track toast.id) {
      <!-- In from above; out folding its row so the toasts below slide up. -->
      <div
        class="group/toast pointer-events-auto relative mb-3 grid grid-rows-[1fr] overflow-hidden rounded-xl border border-shell-header-line bg-shell-card ps-[18px] pe-3 pt-3.5 pb-[17px] text-start shadow-shell-toast motion-safe:animate-toast-in data-leaving:pointer-events-none data-leaving:animate-toast-out"
        [style.--toast-tone]="'var(--shell-toast-' + toast.tone + ')'"
        [attr.data-tone]="toast.tone"
        [attr.data-leaving]="toast.leaving || null"
        [attr.data-paused]="paused().has(toast.id) || null"
        [attr.role]="toast.tone === 'error' || toast.tone === 'warning' ? 'alert' : 'status'"
        (mouseenter)="pause(toast.id)"
        (mouseleave)="resume(toast.id)"
        (focusin)="pause(toast.id)"
        (focusout)="resume(toast.id)"
      >
        <span class="absolute inset-y-0 start-0 w-1 bg-toast-tone" aria-hidden="true"></span>
        <div class="flex min-h-0 items-start gap-3">
          <span
            class="grid size-[34px] shrink-0 place-items-center rounded-full bg-toast-tone"
            aria-hidden="true"
          >
            <span
              class="block size-4.5 bg-shell-toast-glyph mask-size-[100%_100%] mask-no-repeat group-data-[tone=error]/toast:mask-[url(/assets/icons/shell/toast-error.svg)] group-data-[tone=info]/toast:mask-[url(/assets/icons/shell/toast-info.svg)] group-data-[tone=success]/toast:mask-[url(/assets/icons/shell/toast-success.svg)] group-data-[tone=warning]/toast:mask-[url(/assets/icons/shell/toast-warning.svg)]"
            ></span>
          </span>
          <span class="flex min-w-0 flex-1 flex-col gap-0.5 pt-px">
            <span class="text-sm/[21px] font-bold text-shell-ink">{{
              toast.titleKey | translate
            }}</span>
            <span class="text-xs/[18px] whitespace-pre-line text-shell-muted">{{
              toast.message ?? (toast.messageKey | translate)
            }}</span>
          </span>
          <button
            type="button"
            class="-me-1 -mt-1.5 grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-shell-muted transition-colors hover:bg-shell-hover hover:text-shell-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
            [attr.aria-label]="'ui.toast.dismiss' | translate"
            (click)="toasts.dismiss(toast.id)"
          >
            <span
              class="block size-3.5 bg-current mask-[url(/assets/icons/shell/toast-close.svg)] mask-size-[100%_100%] mask-no-repeat"
              aria-hidden="true"
            ></span>
          </button>
        </div>
        <span class="absolute inset-x-0 bottom-0 h-[3px] bg-toast-track" aria-hidden="true">
          <span
            class="block h-full origin-left animate-toast-time bg-toast-tone group-data-paused/toast:animation-paused rtl:origin-right"
            [style.animation-duration.ms]="toast.durationMs"
          ></span>
        </span>
      </div>
    }
  `,
})
export class ToastHost {
  protected readonly toasts = inject(ToastService);
  private readonly language = inject(LanguageService);

  /** Newest first, as drawn. */
  protected readonly newestFirst = computed(() => [...this.toasts.toasts()].reverse());

  /** The toasts under the pointer or holding focus: their time bars stand still. */
  protected readonly paused = signal<ReadonlySet<number>>(new Set());

  /** Host bindings cannot use pipes; `labelOr` tracks the language signal instead. */
  protected readonly regionLabel = computed(() =>
    this.language.labelOr('ui.toast.region', 'Notifications'),
  );

  protected pause(id: number): void {
    this.toasts.pause(id);
    this.paused.update((ids) => new Set(ids).add(id));
  }

  protected resume(id: number): void {
    this.toasts.resume(id);
    this.paused.update((ids) => new Set([...ids].filter((other) => other !== id)));
  }
}
