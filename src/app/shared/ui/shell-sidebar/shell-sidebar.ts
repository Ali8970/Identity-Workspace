import { NgTemplateOutlet } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ShellNavGroup } from '../../layouts/shell-nav.model';

/**
 * The Brooch shell sidebar (Figma "Brooch-AI-Assistant" 97:17), the same in every Brooch app:
 * 246px open, a 92px icon rail when collapsed, the Brooch logo and mark in white.
 */
@Component({
  selector: 'app-shell-sidebar',
  imports: [NgTemplateOutlet, RouterLink, RouterLinkActive, TranslatePipe],
  host: {
    class:
      'flex h-full flex-col overflow-hidden bg-shell-sidebar text-shell-nav-text shadow-shell-sidebar rtl:shadow-shell-sidebar-rtl',
  },
  template: `
    <ng-template #navIcon let-icon>
      <svg
        class="size-5 shrink-0"
        viewBox="0 0 16 16"
        width="20"
        height="20"
        fill="none"
        aria-hidden="true"
      >
        @switch (icon) {
          @case ('applications') {
            <rect
              x="2"
              y="2.5"
              width="5"
              height="5"
              rx="1.2"
              stroke="currentColor"
              stroke-width="1.4"
            />
            <rect
              x="9"
              y="2.5"
              width="5"
              height="5"
              rx="1.2"
              stroke="currentColor"
              stroke-width="1.4"
            />
            <rect
              x="2"
              y="9.5"
              width="5"
              height="4"
              rx="1.2"
              stroke="currentColor"
              stroke-width="1.4"
            />
            <rect
              x="9"
              y="9.5"
              width="5"
              height="4"
              rx="1.2"
              stroke="currentColor"
              stroke-width="1.4"
            />
          }
          @case ('marketplace') {
            <path
              d="M2.5 6 3.6 2.8a1 1 0 0 1 .95-.68h6.9a1 1 0 0 1 .95.68L13.5 6"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
            <path
              d="M2.5 6c0 1 .8 1.8 1.83 1.8S6.17 7 6.17 6c0 1 .82 1.8 1.83 1.8S9.83 7 9.83 6c0 1 .82 1.8 1.84 1.8S13.5 7 13.5 6"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
            <path
              d="M3.5 7.8v5.2a.5.5 0 0 0 .5.5h8a.5.5 0 0 0 .5-.5V7.8M6.5 13.5v-3h3v3"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
          }
          @case ('members') {
            <circle cx="8" cy="5.5" r="2.25" stroke="currentColor" stroke-width="1.4" />
            <path
              d="M3.5 13c.6-2.2 2.2-3.3 4.5-3.3S11.9 10.8 12.5 13"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linecap="round"
            />
          }
          @case ('roles') {
            <path
              d="M8 2.5 13 4.5v4.2c0 2.8-2 4.6-5 5.3-3-.7-5-2.5-5-5.3V4.5L8 2.5Z"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
          }
          @case ('teams') {
            <circle cx="8" cy="3.5" r="1.75" stroke="currentColor" stroke-width="1.4" />
            <circle cx="3.5" cy="12" r="1.75" stroke="currentColor" stroke-width="1.4" />
            <circle cx="12.5" cy="12" r="1.75" stroke="currentColor" stroke-width="1.4" />
            <path
              d="M8 5.5v2M5.5 10.5 7 8M10.5 10.5 9 8"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linecap="round"
            />
          }
          @case ('my-access') {
            <circle cx="8" cy="5.5" r="2.25" stroke="currentColor" stroke-width="1.4" />
            <path
              d="M3.5 13c.6-2.2 2.2-3.3 4.5-3.3S11.9 10.8 12.5 13"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linecap="round"
            />
            <path
              d="M11.5 5.5 12.5 6.5 14.5 4.5"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          }
          @case ('subscription') {
            <rect
              x="2"
              y="3.5"
              width="12"
              height="9"
              rx="1.5"
              stroke="currentColor"
              stroke-width="1.4"
            />
            <path
              d="M2 6.5h12M4.5 10h3"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linecap="round"
            />
          }
          @case ('account') {
            <circle cx="8" cy="8" r="2" stroke="currentColor" stroke-width="1.4" />
            <path
              d="M8 2.5v1.5M8 12v1.5M2.5 8h1.5M12 8h1.5M4.1 4.1l1.1 1.1M10.8 10.8l1.1 1.1M4.1 11.9l1.1-1.1M10.8 5.2l1.1-1.1"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linecap="round"
            />
          }
        }
      </svg>
    </ng-template>

    @if (collapsed()) {
      <div
        class="flex h-[63px] max-w-sidebar-rail shrink-0 items-center justify-center border-b-[0.8px] border-solid border-shell-nav-line"
      >
        <a
          routerLink="/applications"
          class="block"
          [attr.aria-label]="'shell.applications' | translate"
        >
          <img
            class="block h-8 w-14"
            src="/assets/brand/brooch-mark-white.svg"
            width="56"
            height="32"
            alt="Brooch"
            data-ui="sidebar-mark"
          />
        </a>
      </div>

      <nav
        class="min-h-0 max-w-sidebar-rail flex-1 overflow-y-auto px-3.5 py-3 [scrollbar-width:none]"
        [attr.aria-label]="'shell.workspace' | translate"
      >
        @for (group of groups(); track group.labelKey) {
          <ul
            class="m-0 flex list-none flex-col gap-0.5 p-0 not-first:mt-3 not-first:border-t-[0.8px] not-first:border-solid not-first:border-shell-nav-line not-first:pt-3"
          >
            @for (item of group.items; track item.route) {
              <li>
                <a
                  class="flex h-11 w-full items-center justify-center rounded-[9px] transition-colors duration-200 hover:bg-shell-nav-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-shell-nav-text"
                  [routerLink]="item.route"
                  routerLinkActive="bg-shell-nav-active"
                  ariaCurrentWhenActive="page"
                  [attr.aria-label]="item.labelKey | translate"
                  [attr.title]="item.labelKey | translate"
                  (click)="navigate.emit()"
                >
                  <ng-container
                    [ngTemplateOutlet]="navIcon"
                    [ngTemplateOutletContext]="{ $implicit: item.icon }"
                  />
                </a>
              </li>
            }
          </ul>
        }
      </nav>

      @if (userName()) {
        <div
          class="flex max-w-sidebar-rail shrink-0 items-center justify-center border-t-[0.8px] border-solid border-shell-nav-line pt-[17px] pb-4"
          data-ui="sidebar-user"
        >
          <span
            class="grid size-10 place-items-center rounded-full bg-shell-rail-avatar text-base leading-6 font-bold text-shell-rail-avatar-text"
            [attr.title]="userName()"
            aria-hidden="true"
            >{{ userInitial() }}</span
          >
          <span class="sr-only">{{ userName() }}</span>
        </div>
      }
    } @else {
      <div
        class="flex h-[111px] shrink-0 items-center justify-center gap-2 px-7 pt-5 pb-4 shell:min-w-sidebar"
      >
        <a
          routerLink="/applications"
          class="block"
          (click)="navigate.emit()"
          [attr.aria-label]="'shell.applications' | translate"
        >
          <img
            class="block h-[60px] w-[180px]"
            src="/assets/brand/brooch-logo-tagline-white.svg"
            width="180"
            height="60"
            alt="Brooch"
            data-ui="sidebar-logo"
          />
        </a>
        @if (showClose()) {
          <button
            type="button"
            class="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[9px] text-shell-nav-text hover:bg-shell-nav-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-shell-nav-text shell:hidden"
            [attr.aria-label]="'shell.closeSidebar' | translate"
            (click)="closed.emit()"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
          </button>
        }
      </div>

      <nav
        class="min-h-0 flex-1 overflow-y-auto pb-3 shell:min-w-sidebar"
        [attr.aria-label]="'shell.workspace' | translate"
      >
        @for (group of groups(); track group.labelKey) {
          <h2
            class="m-0 px-[22px] pt-[11px] pb-1.5 text-xs leading-[18px] font-bold text-shell-nav-title not-first:mt-0.5"
          >
            {{ group.labelKey | translate }}
          </h2>
          <ul class="m-0 flex list-none flex-col gap-0.5 px-2.5 py-0.5">
            @for (item of group.items; track item.route) {
              <li>
                <a
                  class="relative flex min-h-11 w-full items-center gap-[13px] rounded-[9px] px-[15px] py-[5px] text-start text-sm leading-[21px] font-bold no-underline transition-colors duration-200 hover:bg-shell-nav-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-shell-nav-text"
                  [routerLink]="item.route"
                  routerLinkActive="bg-shell-nav-active shadow-shell-nav-active rtl:shadow-shell-nav-active-rtl"
                  ariaCurrentWhenActive="page"
                  (click)="navigate.emit()"
                >
                  <ng-container
                    [ngTemplateOutlet]="navIcon"
                    [ngTemplateOutletContext]="{ $implicit: item.icon }"
                  />
                  <span class="min-w-0 flex-1">{{ item.labelKey | translate }}</span>
                </a>
              </li>
            }
          </ul>
        }
      </nav>
    }
  `,
})
export class ShellSidebar {
  readonly showClose = input(false);
  /** From 1024px, collapsed by the user: the 92px icon rail. */
  readonly collapsed = input(false);
  readonly groups = input.required<ShellNavGroup[]>();
  readonly userName = input('');
  readonly userInitial = input('?');

  readonly navigate = output<void>();
  readonly closed = output<void>();
}
