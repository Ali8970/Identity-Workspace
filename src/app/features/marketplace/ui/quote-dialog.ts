import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormField, form, maxLength, required, submit, validate } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { SessionStore } from '../../../core/auth/session.store';
import { isHandledApiError } from '../../../core/error/error.model';
import { LanguageService } from '../../../core/i18n/language.service';
import { injectFocusFirstInvalid } from '../../../shared/utils/focus-first-invalid';
import { Listing } from '../models/marketplace.model';
import { MarketplaceStore } from '../services/marketplace.store';
import { LocalizePipe } from './localize.pipe';
import { MarketplaceDialog, PRIMARY_BUTTON, SECONDARY_BUTTON } from './marketplace-dialog';

const NOTES_MAX = 500;

function todayIso(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

/** Ask a service provider for a quote. Nothing is paid through Brooch for services. */
@Component({
  selector: 'app-quote-dialog',
  imports: [TranslatePipe, FormField, LocalizePipe, MarketplaceDialog],
  template: `
    <app-marketplace-dialog
      dataUi="marketplace-quote-dialog"
      [heading]="'marketplace.quote.title' | translate"
      [lead]="
        'marketplace.quote.lead' | translate: { provider: (listing().provider.name | localize) }
      "
      [busy]="busy()"
      (closed)="closed.emit()"
    >
      <form
        id="marketplace-quote-form"
        class="flex flex-col gap-3.5"
        novalidate
        (submit)="onSubmit($event)"
      >
        <div class="flex flex-col gap-1.5">
          <label class="text-[12px] font-semibold text-text-muted" for="quote-city">
            {{ 'marketplace.quote.city' | translate }}
            <span class="text-danger" aria-hidden="true">*</span>
          </label>
          <input
            id="quote-city"
            class="field-control"
            type="text"
            autocomplete="address-level2"
            [formField]="quoteForm.city"
            [attr.aria-invalid]="cityInvalid()"
            [attr.aria-describedby]="cityInvalid() ? 'quote-city-error' : null"
          />
          @if (cityInvalid()) {
            <p class="m-0 text-[12px] text-danger" id="quote-city-error">
              {{ 'marketplace.quote.cityRequired' | translate }}
            </p>
          }
        </div>

        <div class="flex flex-col gap-1.5">
          <label class="text-[12px] font-semibold text-text-muted" for="quote-date">
            {{ 'marketplace.quote.date' | translate }}
            <span class="text-danger" aria-hidden="true">*</span>
          </label>
          <input
            id="quote-date"
            class="field-control"
            type="date"
            [min]="today"
            [formField]="quoteForm.preferredDate"
            [attr.aria-invalid]="dateInvalid()"
            [attr.aria-describedby]="dateInvalid() ? 'quote-date-error' : null"
          />
          @if (dateInvalid()) {
            <p class="m-0 text-[12px] text-danger" id="quote-date-error">
              {{ 'marketplace.quote.dateInvalid' | translate }}
            </p>
          }
        </div>

        <div class="flex flex-col gap-1.5">
          <label class="text-[12px] font-semibold text-text-muted" for="quote-contact">
            {{ 'marketplace.quote.contact' | translate }}
            <span class="text-danger" aria-hidden="true">*</span>
          </label>
          <input
            id="quote-contact"
            class="field-control"
            type="text"
            autocomplete="name"
            [formField]="quoteForm.contactName"
            [attr.aria-invalid]="contactInvalid()"
            [attr.aria-describedby]="contactInvalid() ? 'quote-contact-error' : null"
          />
          @if (contactInvalid()) {
            <p class="m-0 text-[12px] text-danger" id="quote-contact-error">
              {{ 'marketplace.quote.contactRequired' | translate }}
            </p>
          }
        </div>

        <div class="flex flex-col gap-1.5">
          <label class="text-[12px] font-semibold text-text-muted" for="quote-notes">
            {{ 'marketplace.quote.notes' | translate }}
          </label>
          <textarea
            id="quote-notes"
            class="field-control min-h-[88px]"
            [formField]="quoteForm.notes"
            aria-describedby="quote-notes-hint"
          ></textarea>
          <p class="m-0 text-[12px] text-text-muted" id="quote-notes-hint">
            {{
              'marketplace.quote.notesHint'
                | translate: { count: model().notes.length, max: notesMax }
            }}
          </p>
        </div>
      </form>

      <div dialogFooter class="flex w-full flex-wrap items-center justify-between gap-2">
        <button type="button" [class]="secondary" [disabled]="busy()" (click)="closed.emit()">
          {{ 'common.cancel' | translate }}
        </button>
        <button
          type="submit"
          form="marketplace-quote-form"
          [class]="primary"
          [disabled]="busy()"
          [attr.aria-busy]="busy()"
        >
          {{ (busy() ? 'common.working' : 'marketplace.quote.send') | translate }}
        </button>
      </div>
    </app-marketplace-dialog>
  `,
})
export class QuoteDialog {
  private readonly store = inject(MarketplaceStore);
  private readonly session = inject(SessionStore);
  private readonly language = inject(LanguageService);
  private readonly focusFirstInvalid = injectFocusFirstInvalid('[aria-invalid="true"]');

  readonly listing = input.required<Listing>();

  readonly closed = output<void>();
  readonly sent = output<void>();

  protected readonly primary = PRIMARY_BUTTON;
  protected readonly secondary = SECONDARY_BUTTON;
  protected readonly notesMax = NOTES_MAX;
  protected readonly today = todayIso();

  protected readonly model = signal({
    city: '',
    preferredDate: '',
    contactName: this.ownerName(),
    notes: '',
  });

  protected readonly quoteForm = form(this.model, (schema) => {
    required(schema.city);
    required(schema.preferredDate);
    required(schema.contactName);
    maxLength(schema.notes, NOTES_MAX);
    validate(schema.preferredDate, ({ value }) =>
      value() && value() < this.today ? { kind: 'pastDate' } : null,
    );
  });

  protected readonly busy = signal(false);
  private readonly submitted = signal(false);

  protected readonly cityInvalid = computed(
    () => this.submitted() && this.quoteForm.city().invalid(),
  );
  protected readonly dateInvalid = computed(
    () => this.submitted() && this.quoteForm.preferredDate().invalid(),
  );
  protected readonly contactInvalid = computed(
    () => this.submitted() && this.quoteForm.contactName().invalid(),
  );

  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.submitted.set(true);
    this.focusFirstInvalid();
    void submit(this.quoteForm, async () => {
      this.busy.set(true);
      try {
        const value = this.model();
        await this.store.requestQuote({
          listingId: this.listing().id,
          city: value.city.trim(),
          preferredDate: value.preferredDate,
          contactName: value.contactName.trim(),
          notes: value.notes.trim(),
        });
        this.sent.emit();
      } catch (error: unknown) {
        if (!isHandledApiError(error)) {
          throw error;
        }
      } finally {
        this.busy.set(false);
      }
    });
  }

  private ownerName(): string {
    const user = this.session.current()?.user;
    return user ? this.language.pick(user.nameAr, user.nameEn) : '';
  }
}
