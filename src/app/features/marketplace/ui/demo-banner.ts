import { Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/** Shown on every Marketplace screen while the data is fictional. */
@Component({
  selector: 'app-demo-banner',
  imports: [TranslatePipe],
  template: `
    <div
      class="flex items-start gap-2.5 rounded-[10px] border-[1.468px] border-warning/50 bg-warning-bg px-4 py-3 text-[13px] leading-normal text-warning-text"
      role="note"
      data-ui="marketplace-demo-banner"
    >
      <svg class="mt-0.5 size-4 shrink-0" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="6.25" stroke="currentColor" stroke-width="1.5" />
        <path d="M8 7v4M8 5h.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
      </svg>
      <span>
        <strong class="font-bold">{{ 'marketplace.demo.title' | translate }}</strong>
        {{ 'marketplace.demo.body' | translate }}
      </span>
    </div>
  `,
})
export class DemoBanner {}
