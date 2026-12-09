import { Component, computed, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../../core/i18n/language.service';
import { formatDay } from '../../../shared/utils/format-date-time';
import { PillTone, StatusPill } from '../models/marketplace-state';

const TONES: Record<PillTone, string> = {
  success: 'border-success bg-success-bg text-success-text',
  info: 'border-info/40 bg-info-bg text-info-text',
  warning: 'border-warning/50 bg-warning-bg text-warning-text',
  danger: 'border-danger/40 bg-danger-bg text-danger',
  neutral: 'border-border-button bg-surface-muted text-text-muted',
};

/** A status label — always text, never colour alone. */
@Component({
  selector: 'app-status-pill',
  imports: [TranslatePipe],
  host: { class: 'inline-flex shrink-0' },
  template: `
    <span [class]="toneClass()">
      <span class="size-1.5 rounded-full bg-current" aria-hidden="true"></span>
      {{ pill().key | translate: { date: day() } }}
    </span>
  `,
})
export class StatusPillView {
  private readonly language = inject(LanguageService);

  readonly pill = input.required<StatusPill>();

  protected readonly toneClass = computed(
    () =>
      `inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] leading-[18px] font-semibold whitespace-nowrap ${TONES[this.pill().tone]}`,
  );
  protected readonly day = computed(
    () => formatDay(this.pill().date, this.language.current()) ?? '',
  );
}
