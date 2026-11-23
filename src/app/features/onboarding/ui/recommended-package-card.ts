import { Component, computed, inject, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../../core/i18n/language.service';
import { AvailablePackageView } from '../../../models/subscription.model';
import { formatCount } from '../../../shared/utils/format-number';
import { PackageCard } from './package-card';

/**
 * The package Brooch suggested to this company, shown first. It is information only: the card
 * is the same selectable package card as the others, nothing is pre-selected, and the owner
 * stays free to pick any package. A private package reads as prepared for this company.
 */
@Component({
  selector: 'app-recommended-package-card',
  imports: [TranslatePipe, PackageCard],
  // Kept here, not in the global auth styles, so they load with the onboarding page only.
  styles: `
    :host { display: block; }
    .auth-package-recommended {
      --recommended-accent: var(--info, var(--primary));
      --recommended-soft: var(--info-soft, var(--primary-light));
      --recommended-ink: var(--info, var(--primary));
      display: grid;
      gap: 0.7rem;
      padding: 0.85rem;
      border: 1.468px solid var(--recommended-accent);
      border-radius: 14px;
      background: var(--recommended-soft);
    }
    .auth-package-recommended--exclusive {
      --recommended-accent: var(--warning-border, var(--warning));
      --recommended-soft: var(--warning-soft);
      --recommended-ink: var(--warning-ink, var(--warning));
    }
    .auth-package-recommended__header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem 0.65rem;
      margin: 0;
    }
    .auth-package-recommended__label {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.2rem 0.7rem;
      border-radius: 999px;
      background: var(--bg-surface, var(--surface));
      color: var(--recommended-ink);
      font-size: 0.75rem;
      font-weight: 700;
      box-shadow: inset 0 0 0 1.468px var(--recommended-accent);
    }
    .auth-package-recommended__label svg { width: 0.9rem; height: 0.9rem; }
    .auth-package-recommended__message { color: var(--text); font-size: 0.8125rem; font-weight: 600; }
    .auth-package-recommended__features {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
      gap: 0 1rem;
      margin: 0;
      font-size: 0.78rem;
    }
    .auth-package-recommended__features div {
      display: flex;
      justify-content: space-between;
      gap: 0.5rem;
      padding: 0.35rem 0;
      border-bottom: 1px dashed var(--border-button, var(--line));
    }
    .auth-package-recommended__features dt { color: var(--muted, var(--text-muted)); }
    .auth-package-recommended__features dd { margin: 0; font-weight: 700; }
    @media (max-width: 480px) {
      .auth-package-recommended__features { grid-template-columns: 1fr; }
    }
  `,
  template: `
    <section
      class="auth-package-recommended"
      [class.auth-package-recommended--exclusive]="exclusive()"
      [attr.aria-label]="label() | translate"
      data-recommended-package
    >
      <p class="auth-package-recommended__header">
        <span class="auth-package-recommended__label">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.4"
            aria-hidden="true"
          >
            @if (exclusive()) {
              <path
                d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.8 6.7 19.4l1.2-6L3.4 9.3l6-.7z"
                stroke-linejoin="round"
              />
            } @else {
              <path d="m5 12.5 4.5 4.5L19 7.5" stroke-linecap="round" stroke-linejoin="round" />
            }
          </svg>
          {{ label() | translate }}
        </span>
        <span class="auth-package-recommended__message">{{ message() | translate }}</span>
      </p>

      <app-package-card
        [package]="package()"
        [selected]="selected()"
        [busy]="busy()"
        (chosen)="chosen.emit($event)"
      />

      @if (limits().length > 0) {
        <dl class="auth-package-recommended__features">
          @for (limit of limits(); track limit.code) {
            <div>
              <dt>{{ limit.name }}</dt>
              <dd>{{ limit.value }}</dd>
            </div>
          }
        </dl>
      }
    </section>
  `,
})
export class RecommendedPackageCard {
  private readonly language = inject(LanguageService);
  readonly package = input.required<AvailablePackageView>();
  readonly selected = input(false);
  readonly busy = input(false);
  readonly chosen = output<AvailablePackageView>();

  protected readonly exclusive = computed(() => this.package().isPrivate === true);
  protected readonly label = computed(() =>
    this.exclusive()
      ? 'onboarding.package.recommended.exclusiveLabel'
      : 'onboarding.package.recommended.label',
  );
  protected readonly message = computed(() =>
    this.exclusive()
      ? 'onboarding.package.recommended.exclusiveMessage'
      : 'onboarding.package.recommended.message',
  );
  /** The limits the package sets (users, teams…), so the owner sees what the suggestion holds. */
  protected readonly limits = computed(() =>
    this.package()
      .features.filter((feature) => feature.limit !== null)
      .map((feature) => ({
        code: feature.code,
        name: this.language.pick(feature.nameAr, feature.nameEn) || feature.code,
        value: formatCount(feature.limit ?? 0, this.language.current()),
      })),
  );
}
