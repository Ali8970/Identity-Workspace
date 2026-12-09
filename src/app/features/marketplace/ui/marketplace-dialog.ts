import { Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { FocusTrap } from '../../../shared/ui/focus-trap/focus-trap';

let nextDialogId = 0;

/**
 * The frame shared by the Marketplace dialogs (subscribe, connect, request a quote): the
 * workspace dialog look, focus trapping, Escape and backdrop close — refused while busy.
 * Body goes in the default slot, buttons in `[dialogFooter]`.
 */
@Component({
  selector: 'app-marketplace-dialog',
  imports: [TranslatePipe, FocusTrap],
  template: `
    <div class="workspace-dialog" role="presentation">
      <button
        type="button"
        class="workspace-dialog__backdrop"
        tabindex="-1"
        [attr.aria-label]="'common.close' | translate"
        (click)="requestClose()"
      ></button>
      <div
        class="workspace-dialog__panel"
        style="inline-size: min(100%, 36rem); max-block-size: calc(100dvh - 2.5rem)"
        role="dialog"
        aria-modal="true"
        [attr.aria-labelledby]="titleId"
        [attr.data-ui]="dataUi()"
        appFocusTrap
        (dismiss)="requestClose()"
      >
        <header class="workspace-dialog__head">
          <div class="min-w-0">
            <h2 class="workspace-dialog__title" [id]="titleId">{{ heading() }}</h2>
            @if (lead()) {
              <p class="workspace-dialog__lead">{{ lead() }}</p>
            }
          </div>
          <button
            type="button"
            class="workspace-dialog__close"
            [attr.aria-label]="'common.close' | translate"
            [disabled]="busy()"
            (click)="requestClose()"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>

        <div class="workspace-dialog__body overflow-y-auto">
          <ng-content />
        </div>

        <footer class="workspace-dialog__footer">
          <ng-content select="[dialogFooter]" />
        </footer>
      </div>
    </div>
  `,
})
export class MarketplaceDialog {
  readonly heading = input.required<string>();
  readonly lead = input<string>();
  readonly busy = input(false);
  readonly dataUi = input<string>();

  readonly closed = output<void>();

  protected readonly titleId = `marketplace-dialog-title-${++nextDialogId}`;

  protected requestClose(): void {
    if (!this.busy()) {
      this.closed.emit();
    }
  }
}

/** Secondary button look used in Marketplace dialog footers. */
export const SECONDARY_BUTTON =
  'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border-[1.468px] border-border-button bg-surface px-3.5 text-[13px] font-semibold text-text no-underline hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50';

/** Primary button look (the project's `btn-primary`). */
export const PRIMARY_BUTTON =
  'btn-primary inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border-0 px-4 text-[13px] font-semibold text-on-primary no-underline disabled:cursor-not-allowed disabled:opacity-50';
