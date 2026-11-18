import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MyCompanyDto } from '../../../models/auth.model';
import { LanguageService } from '../../../core/i18n/language.service';
import { ThemeService } from '../../../core/theme/theme.service';
import { ConfirmDialog } from '../confirm-dialog/confirm-dialog';

/**
 * The Brooch shell header (Figma "Brooch-AI-Assistant" 52:7941), the same in every Brooch app: the
 * sidebar toggle at the start, then the Account company switcher; at the end language, theme and the
 * avatar menu (Account, Sign out). Account is the hub, so it has no platform switcher.
 */
@Component({
  selector: 'app-shell-header',
  imports: [TranslatePipe, ConfirmDialog, RouterLink],
  template: `
    <header
      class="sticky top-0 z-20 flex h-15 items-center gap-4 border-b-[0.8px] border-solid border-shell-header-line bg-shell-header px-7 text-shell-ink max-md:gap-2 max-md:px-4"
    >
      <button
        type="button"
        class="inline-flex size-[34px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-shell-ink hover:bg-shell-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary shell:hidden"
        [attr.aria-label]="'shell.openSidebar' | translate"
        (click)="menu.emit()"
      >
        <span
          class="block size-5 bg-current mask-[url(/assets/icons/shell/menu.svg)] mask-size-[100%_100%] mask-no-repeat"
          aria-hidden="true"
        ></span>
      </button>

      <button
        type="button"
        class="inline-flex size-[34px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-shell-ink hover:bg-shell-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-shell:hidden"
        data-ui="sidebar-toggle"
        [attr.aria-expanded]="!desktopSidebarCollapsed()"
        aria-controls="app-main-sidebar"
        [attr.aria-label]="
          (desktopSidebarCollapsed() ? 'shell.openSidebar' : 'shell.closeSidebar') | translate
        "
        (click)="toggleDesktopSidebar.emit()"
      >
        <span
          class="block size-5 bg-current mask-[url(/assets/icons/shell/sidebar.svg)] mask-size-[100%_100%] mask-no-repeat rtl:-scale-x-100"
          aria-hidden="true"
        ></span>
      </button>

      <!-- Account-only: company switcher -->
      <div class="relative min-w-0 max-sm:hidden">
        @if (tenantMenuOpen()) {
          <button
            type="button"
            class="fixed inset-0 z-10 cursor-default border-0 bg-transparent"
            [attr.aria-label]="'shell.closeCompanyMenu' | translate"
            (click)="closeTenantMenu()"
          ></button>
        }

        <button
          type="button"
          class="relative z-20 inline-flex h-10 max-w-[28rem] min-w-[14rem] cursor-pointer items-center gap-2.5 rounded-[9px] border border-solid border-shell-switch-line bg-shell-switch px-3 text-start text-shell-ink disabled:cursor-not-allowed disabled:opacity-60"
          [disabled]="switching() || companies().length === 0"
          [attr.aria-busy]="switching()"
          [attr.aria-expanded]="tenantMenuOpen()"
          [attr.aria-label]="'shell.companyMenu' | translate"
          [attr.title]="tenantName()"
          aria-haspopup="menu"
          (click)="toggleTenantMenu()"
        >
          @if (switching()) {
            <span class="ui-spinner" aria-hidden="true"></span>
          } @else {
            <span
              class="grid size-7 shrink-0 place-items-center rounded-full bg-shell-avatar text-xs font-bold text-shell-avatar-text"
              aria-hidden="true"
            >
              {{ tenantInitial() }}
            </span>
          }
          <span class="min-w-0 flex-1">
            <span class="block truncate text-xs leading-[18px] font-bold">{{ tenantName() }}</span>
            <span class="block truncate text-[11px] leading-4 text-shell-muted">
              {{ currentStanding() | translate }}
            </span>
          </span>
          <span
            class="block size-[13px] shrink-0 rotate-90 bg-current mask-[url(/assets/icons/shell/chevron.svg)] mask-size-[100%_100%] mask-no-repeat"
            aria-hidden="true"
          ></span>
        </button>

        @if (tenantMenuOpen()) {
          <div
            class="absolute start-0 z-30 mt-2 w-[min(100vw-2rem,32rem)] min-w-full overflow-hidden rounded-xl border border-solid border-shell-header-line bg-shell-header p-1.5 shadow-shell-card"
            role="menu"
          >
            @if (companies().length > 7) {
              <div class="border-b border-solid border-shell-header-line px-2 py-2">
                <input
                  type="search"
                  class="field-control"
                  [value]="tenantSearch()"
                  (input)="tenantSearch.set($any($event.target).value)"
                  [placeholder]="'shell.findCompany' | translate"
                  [attr.aria-label]="'shell.findCompany' | translate"
                />
              </div>
            }
            <div class="max-h-72 overflow-y-auto py-1">
              @for (company of filteredCompanies(); track company.tenantMembershipId) {
                <button
                  type="button"
                  role="menuitemradio"
                  class="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-start text-sm text-shell-ink hover:bg-shell-hover disabled:cursor-not-allowed disabled:opacity-50 data-current:bg-shell-hover"
                  [attr.data-current]="isCurrent(company) || null"
                  [attr.aria-checked]="isCurrent(company)"
                  [disabled]="!company.isSelectable || switching()"
                  (click)="chooseCompany(company)"
                >
                  <span
                    class="grid size-8 shrink-0 place-items-center rounded-full bg-shell-avatar text-xs font-bold text-shell-avatar-text"
                    aria-hidden="true"
                  >
                    {{ initialFor(company) }}
                  </span>
                  <span class="min-w-0 flex-1">
                    <span class="block truncate font-bold">{{ companyLabel(company) }}</span>
                    <span class="block truncate text-[11px] text-shell-muted">{{
                      companyMeta(company)
                    }}</span>
                  </span>
                  @if (isCurrent(company)) {
                    <svg
                      class="size-4 shrink-0 text-info"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.25"
                      aria-hidden="true"
                    >
                      <path d="m5 12.5 4.5 4.5L19 7" />
                    </svg>
                  }
                </button>
              } @empty {
                <p class="px-3 py-4 text-[13px] text-shell-muted">
                  {{ 'shell.noCompanyMatch' | translate }}
                </p>
              }
            </div>
          </div>
        }
      </div>

      <div class="ms-auto flex min-w-0 items-center gap-2">
        <button
          type="button"
          class="inline-flex h-[37px] shrink-0 cursor-pointer items-center justify-center gap-[7px] rounded-lg border-[0.8px] border-solid border-shell-control-line bg-shell-control px-[11px] text-shell-ink hover:bg-shell-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          data-ui="language-button"
          [attr.aria-label]="'shell.language' | translate"
          (click)="toggleLanguage()"
        >
          <span
            class="block size-[15px] shrink-0 bg-current mask-[url(/assets/icons/shell/globe.svg)] mask-size-[100%_100%] mask-no-repeat"
            aria-hidden="true"
          ></span>
          <span class="text-xs leading-[18px] font-bold">{{
            currentLanguage() === 'ar' ? 'EN' : 'عربي'
          }}</span>
        </button>

        <button
          type="button"
          class="inline-flex size-[34px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-shell-ink hover:bg-shell-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          [attr.aria-pressed]="isDark()"
          [attr.aria-label]="(isDark() ? 'shell.themeLight' : 'shell.themeDark') | translate"
          (click)="theme.toggle()"
        >
          @if (isDark()) {
            <span
              class="block size-[19px] bg-current mask-[url(/assets/icons/shell/sun.svg)] mask-size-[100%_100%] mask-no-repeat"
              aria-hidden="true"
            ></span>
          } @else {
            <span
              class="block size-[19px] bg-current mask-[url(/assets/icons/shell/moon.svg)] mask-size-[100%_100%] mask-no-repeat"
              aria-hidden="true"
            ></span>
          }
        </button>

        <div class="relative flex shrink-0">
          <button
            type="button"
            class="flex cursor-pointer items-center gap-2 rounded-full border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            data-ui="user-profile"
            [attr.aria-expanded]="userMenuOpen()"
            aria-haspopup="menu"
            [attr.aria-label]="'shell.userMenu' | translate"
            (click)="userMenuOpen.update((open) => !open)"
          >
            <span
              class="block size-[13px] shrink-0 bg-current text-shell-ink mask-[url(/assets/icons/shell/chevron.svg)] mask-size-[100%_100%] mask-no-repeat ltr:-scale-x-100 transition-[rotate] duration-200 data-open:rotate-90"
              [attr.data-open]="userMenuOpen() || null"
              aria-hidden="true"
            ></span>
            <span
              class="grid size-[35px] shrink-0 place-items-center rounded-full bg-shell-avatar text-base leading-6 font-bold text-shell-avatar-text"
              aria-hidden="true"
              >{{ userInitial() }}</span
            >
          </button>

          @if (userMenuOpen()) {
            <button
              type="button"
              class="fixed inset-0 z-10 cursor-default border-0 bg-transparent"
              [attr.aria-label]="'common.close' | translate"
              (click)="userMenuOpen.set(false)"
            ></button>
            <div
              class="absolute end-0 top-[calc(100%+8px)] z-20 w-64 overflow-hidden rounded-xl border border-solid border-shell-header-line bg-shell-header text-shell-ink shadow-shell-card"
              data-ui="user-dropdown"
              role="menu"
            >
              <div
                class="flex items-center gap-3 border-b border-solid border-shell-header-line px-4 py-3"
              >
                <span
                  class="grid size-[35px] shrink-0 place-items-center rounded-full bg-shell-avatar text-base leading-6 font-bold text-shell-avatar-text"
                  aria-hidden="true"
                  >{{ userInitial() }}</span
                >
                <span class="min-w-0 text-start">
                  <span class="block truncate text-sm leading-5 font-bold">{{ userName() }}</span>
                  <span class="block truncate text-xs leading-[18px] text-shell-muted" dir="ltr">{{
                    userEmail()
                  }}</span>
                </span>
              </div>
              <a
                routerLink="/account"
                class="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-start text-sm leading-5 font-bold no-underline hover:bg-shell-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                role="menuitem"
                (click)="userMenuOpen.set(false)"
              >
                <span
                  class="block size-[18px] shrink-0 bg-current mask-[url(/assets/icons/shell/user.svg)] mask-size-[100%_100%] mask-no-repeat"
                  aria-hidden="true"
                ></span>
                <span class="flex-1">{{ 'shell.account' | translate }}</span>
              </a>
              <button
                type="button"
                class="flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent px-4 py-3 text-start text-sm leading-5 font-bold text-shell-danger hover:bg-shell-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                role="menuitem"
                (click)="askSignOut()"
              >
                <span
                  class="block size-[18px] shrink-0 bg-current mask-[url(/assets/icons/shell/sign-out.svg)] mask-size-[100%_100%] mask-no-repeat rtl:-scale-x-100"
                  aria-hidden="true"
                ></span>
                <span class="flex-1">{{ 'shell.logout' | translate }}</span>
              </button>
            </div>
          }
        </div>
      </div>
    </header>

    @if (confirmingSignOut()) {
      <app-confirm-dialog
        title="shell.logout"
        body="shell.signOutConfirm"
        confirmLabel="shell.logout"
        cancelLabel="common.cancel"
        busyLabel="shell.signingOut"
        [destructive]="true"
        [busy]="loggingOut()"
        (confirmed)="confirmSignOut()"
        (cancelled)="cancelSignOut()"
      />
    }
  `,
})
export class ShellHeader {
  protected readonly theme = inject(ThemeService);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);

  protected readonly isDark = computed(() => this.theme.resolved() === 'dark');

  readonly desktopSidebarCollapsed = input(false);
  readonly companies = input.required<MyCompanyDto[]>();
  readonly currentMembershipId = input('');
  readonly tenantName = input('');
  readonly userName = input('');
  readonly userEmail = input('');
  readonly userInitial = input('?');
  readonly currentLanguage = input<'en' | 'ar'>('en');
  readonly switching = input(false);
  readonly loggingOut = input(false);

  readonly menu = output<void>();
  readonly toggleDesktopSidebar = output<void>();
  readonly switchCompany = output<string>();
  readonly languageChange = output<'en' | 'ar'>();
  readonly logout = output<void>();

  protected readonly tenantMenuOpen = signal(false);
  protected readonly tenantSearch = signal('');
  protected readonly userMenuOpen = signal(false);
  protected readonly confirmingSignOut = signal(false);

  protected readonly filteredCompanies = computed(() => {
    const term = this.tenantSearch().trim().toLowerCase();
    const all = this.companies();
    if (!term) {
      return all;
    }
    return all.filter((company) =>
      [company.companyNameEn, company.companyNameAr, company.code].some((value) =>
        (value ?? '').toLowerCase().includes(term),
      ),
    );
  });

  private readonly currentCompany = computed(() =>
    this.companies().find((company) => company.tenantMembershipId === this.currentMembershipId()),
  );

  protected readonly currentStanding = computed(() => {
    const company = this.currentCompany();
    if (company?.isOwner) {
      return 'shell.roleOwner';
    }
    return 'shell.roleMember';
  });

  protected readonly tenantInitial = computed(() => {
    const company = this.currentCompany();
    return company ? this.initialFor(company) : this.tenantName().trim().charAt(0) || '?';
  });

  private readonly duplicateNameKeys = computed(() => {
    const counts = new Map<string, number>();
    for (const company of this.companies()) {
      const key = this.companyLabel(company).toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return new Set([...counts.entries()].filter(([, count]) => count > 1).map(([key]) => key));
  });

  protected toggleLanguage(): void {
    this.languageChange.emit(this.currentLanguage() === 'en' ? 'ar' : 'en');
  }

  protected toggleTenantMenu(): void {
    this.tenantMenuOpen.update((open) => !open);
    if (!this.tenantMenuOpen()) {
      this.tenantSearch.set('');
    }
  }

  protected closeTenantMenu(): void {
    this.tenantMenuOpen.set(false);
    this.tenantSearch.set('');
  }

  protected chooseCompany(company: MyCompanyDto): void {
    if (!company.isSelectable || this.isCurrent(company)) {
      this.closeTenantMenu();
      return;
    }
    this.closeTenantMenu();
    this.switchCompany.emit(company.tenantMembershipId);
  }

  protected isCurrent(company: MyCompanyDto): boolean {
    return company.tenantMembershipId === this.currentMembershipId();
  }

  protected companyLabel(company: MyCompanyDto): string {
    return (
      this.language.pick(company.companyNameAr, company.companyNameEn).trim() || company.code || '?'
    );
  }

  protected companyMeta(company: MyCompanyDto): string {
    const parts: string[] = [];
    if (this.duplicateNameKeys().has(this.companyLabel(company).toLowerCase()) && company.code) {
      parts.push(company.code);
    }
    if (!company.isSelectable) {
      parts.push(this.translate.instant('shell.companyUnavailable'));
    } else if (company.isOwner) {
      parts.push(this.translate.instant('shell.roleOwner'));
    }
    return parts.join(' · ');
  }

  protected initialFor(company: MyCompanyDto): string {
    return this.companyLabel(company).trim().charAt(0).toUpperCase() || '?';
  }

  protected askSignOut(): void {
    this.userMenuOpen.set(false);
    this.confirmingSignOut.set(true);
  }

  protected cancelSignOut(): void {
    if (this.loggingOut()) {
      return;
    }
    this.confirmingSignOut.set(false);
  }

  protected confirmSignOut(): void {
    this.logout.emit();
  }
}
