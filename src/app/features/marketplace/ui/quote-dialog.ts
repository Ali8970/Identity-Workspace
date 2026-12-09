import { Component, computed, inject, input, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import {
  FormField,
  email,
  form,
  maxLength,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { GeoApi, GeoArea } from '../../../core/api/geo-api.service';
import { SessionStore } from '../../../core/auth/session.store';
import { isHandledApiError } from '../../../core/error/error.model';
import { LanguageService } from '../../../core/i18n/language.service';
import { injectFocusFirstInvalid } from '../../../shared/utils/focus-first-invalid';
import { valueOr } from '../../../shared/utils/resource-value';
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

/**
 * Ask a service provider for a quote. Nothing is paid through Brooch for services.
 *
 * The city comes from the platform's geo lookup (`GET /geo/cities`) so a provider gets a known
 * city rather than free text, and the email is where the provider replies — it starts as the
 * signed-in user's address and can be changed.
 */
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
          <select
            id="quote-city"
            class="field-control"
            [formField]="quoteForm.cityId"
            [attr.aria-busy]="citiesLoading()"
            [attr.aria-invalid]="cityInvalid()"
            [attr.aria-describedby]="cityDescribedBy()"
          >
            <option value="" disabled>
              {{
                (citiesLoading() ? 'marketplace.quote.cityLoading' : 'marketplace.quote.cityPick')
                  | translate
              }}
            </option>
            @for (city of cities(); track city.id) {
              <option [value]="city.id">{{ cityName(city) }}</option>
            }
          </select>
          @if (citiesFailed()) {
            <p
              class="m-0 flex flex-wrap items-center gap-x-2 text-[12px] text-danger"
              id="quote-city-load-error"
              role="alert"
            >
              {{ 'marketplace.quote.cityLoadFailed' | translate }}
              <button
                type="button"
                class="cursor-pointer border-0 bg-transparent p-0 text-[12px] font-semibold text-primary underline"
                (click)="citiesResource.reload()"
              >
                {{ 'common.retry' | translate }}
              </button>
            </p>
          } @else if (cityInvalid()) {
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
          <label class="text-[12px] font-semibold text-text-muted" for="quote-email">
            {{ 'marketplace.quote.email' | translate }}
            <span class="text-danger" aria-hidden="true">*</span>
          </label>
          <input
            id="quote-email"
            class="field-control"
            type="email"
            dir="ltr"
            autocomplete="email"
            inputmode="email"
            [formField]="quoteForm.contactEmail"
            [attr.aria-invalid]="emailInvalid()"
            [attr.aria-describedby]="emailInvalid() ? 'quote-email-error' : 'quote-email-hint'"
          />
          @if (emailInvalid()) {
            <p class="m-0 text-[12px] text-danger" id="quote-email-error">
              {{ emailErrorKey() | translate }}
            </p>
          } @else {
            <p class="m-0 text-[12px] text-text-muted" id="quote-email-hint">
              {{ 'marketplace.quote.emailHint' | translate }}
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
  private readonly geo = inject(GeoApi);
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

  protected readonly citiesResource = rxResource({
    stream: () => this.geo.cities(),
    defaultValue: [] as GeoArea[],
  });
  protected readonly citiesLoading = computed(() => this.citiesResource.isLoading());
  protected readonly citiesFailed = computed(() => this.citiesResource.status() === 'error');
  /** Alphabetical in the language on screen. */
  protected readonly cities = computed(() => {
    const collator = new Intl.Collator(this.language.current());
    return [...valueOr(this.citiesResource, [] as GeoArea[])].sort((a, b) =>
      collator.compare(this.cityName(a), this.cityName(b)),
    );
  });

  protected readonly model = signal({
    cityId: '',
    preferredDate: '',
    contactName: this.ownerName(),
    contactEmail: this.session.current()?.user.email ?? '',
    notes: '',
  });

  protected readonly quoteForm = form(this.model, (schema) => {
    required(schema.cityId);
    required(schema.preferredDate);
    required(schema.contactName);
    required(schema.contactEmail);
    email(schema.contactEmail);
    maxLength(schema.notes, NOTES_MAX);
    validate(schema.preferredDate, ({ value }) =>
      value() && value() < this.today ? { kind: 'pastDate' } : null,
    );
  });

  protected readonly busy = signal(false);
  private readonly submitted = signal(false);

  protected readonly cityInvalid = computed(
    () => this.submitted() && this.quoteForm.cityId().invalid(),
  );
  protected readonly dateInvalid = computed(
    () => this.submitted() && this.quoteForm.preferredDate().invalid(),
  );
  protected readonly contactInvalid = computed(
    () => this.submitted() && this.quoteForm.contactName().invalid(),
  );
  protected readonly emailInvalid = computed(
    () => this.submitted() && this.quoteForm.contactEmail().invalid(),
  );
  protected readonly emailErrorKey = computed(() =>
    this.quoteForm.contactEmail().value().trim()
      ? 'marketplace.quote.emailInvalid'
      : 'marketplace.quote.emailRequired',
  );
  protected readonly cityDescribedBy = computed(() => {
    if (this.citiesFailed()) {
      return 'quote-city-load-error';
    }
    return this.cityInvalid() ? 'quote-city-error' : null;
  });

  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.submitted.set(true);
    this.focusFirstInvalid();
    void submit(this.quoteForm, async () => {
      this.busy.set(true);
      try {
        const value = this.model();
        const city = this.cities().find((c) => c.id === value.cityId);
        if (!city) {
          return;
        }
        await this.store.requestQuote({
          listingId: this.listing().id,
          cityId: city.id,
          city: { ar: city.nameAr, en: city.nameEn },
          preferredDate: value.preferredDate,
          contactName: value.contactName.trim(),
          contactEmail: value.contactEmail.trim(),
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

  protected cityName(city: GeoArea): string {
    return this.language.pick(city.nameAr, city.nameEn);
  }

  private ownerName(): string {
    const user = this.session.current()?.user;
    return user ? this.language.pick(user.nameAr, user.nameEn) : '';
  }
}
