import { Component, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { BroochError } from '../../../../core/error/error.model';
import { GlobalErrorService } from '../../../../core/error/global-error.service';
import { rxResource } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../../../core/auth/session.store';
import { failureStatus } from '../../../../core/error/error.model';
import { ApplicationLabels } from '../../../../core/i18n/application-labels.service';
import { LanguageService } from '../../../../core/i18n/language.service';
import { ConfirmDialog } from '../../../../shared/ui/confirm-dialog/confirm-dialog';
import { applicationModifier } from '../../../../shared/ui/display';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { ErrorPanel } from '../../../../shared/ui/error-panel/error-panel';
import type { ListStatCard } from '../../../../shared/ui/list-stats/list-stat-card';
import { ListStats } from '../../../../shared/ui/list-stats/list-stats';
import { PageHeader } from '../../../../shared/ui/page-header/page-header';
import { valueOr } from '../../../../shared/utils/resource-value';
import {
  MemberListItem,
  PermissionCatalogItem,
  RoleListItem,
} from '../../models/workspace-feature.model';
import { RoleGrantScope, RolesService } from '../../services/roles.service';
import { RoleDetailsDialog } from './role-details-dialog';
import {
  RoleApplicationOption,
  RoleFormDialog,
  RoleFormMode,
  RoleFormResult,
} from './role-form-dialog';
import { RolesSkeleton } from './roles.skeleton';

type StatusFilter = '' | 'active' | 'inactive';

const EMPTY_CATALOG: { roles: RoleListItem[]; permissions: PermissionCatalogItem[] } = {
  roles: [],
  permissions: [],
};

interface RoleNotice {
  key: string;
  name: string;
}

@Component({
  selector: 'app-roles-page',
  imports: [
    TranslatePipe,
    ConfirmDialog,
    RoleDetailsDialog,
    RoleFormDialog,
    RolesSkeleton,
    PageHeader,
    ListStats,
    EmptyState,
    ErrorPanel,
  ],
  template: `
    <div>
      <app-page-header
        [title]="'roles.title' | translate"
        [description]="(canManage() ? 'roles.subtitle' : 'roles.subtitleReadOnly') | translate"
      >
        @if (canManage()) {
          <button
            type="button"
            class="btn-primary inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border-0 px-3.5 text-[13px] font-semibold text-on-primary disabled:cursor-not-allowed disabled:opacity-50"
            id="roles-add-button"
            aria-haspopup="dialog"
            [disabled]="initialLoading() || loadFailed() || applications().length === 0"
            (click)="openCreate()"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              aria-hidden="true"
              class="size-4"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            {{ 'roles.add' | translate }}
          </button>
        }
      </app-page-header>

      @if (!loadFailed()) {
        <div class="mb-4">
          <app-list-stats [stats]="roleStats()" [loading]="initialLoading()" />
        </div>
      }

      @if (notice(); as current) {
        <div
          class="mb-4 flex flex-wrap items-center gap-3 rounded-[10px] border-[1.468px] border-success bg-success-bg px-4 py-3 text-[13px] text-success-text"
          role="status"
        >
          <span class="min-w-0 flex-1">
            {{ current.key | translate: { name: current.name } }}
          </span>
          <button
            type="button"
            class="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-success-text hover:bg-surface"
            [attr.aria-label]="'roles.notice.dismiss' | translate"
            (click)="notice.set(null)"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              aria-hidden="true"
              class="size-4"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
      }

      @if (initialLoading()) {
        <app-roles-skeleton [label]="'roles.loading' | translate" />
      } @else if (loadFailed()) {
        <app-error-panel
          [title]="(loadDenied() ? 'common.noAccess' : 'common.loadFailed') | translate"
          [detail]="loadDenied() ? ('common.noAccessBody' | translate) : undefined"
          [retryLabel]="loadDenied() ? undefined : ('common.retry' | translate)"
          (retry)="reload()"
        />
      } @else {
        <section
          class="list-table-panel overflow-hidden rounded-[10px] border-[1.468px] border-border-button bg-surface shadow-[var(--shadow-card)]"
          aria-labelledby="roles-list-heading"
        >
          <div
            class="flex flex-wrap items-center justify-between gap-2 border-b-[1.468px] border-border-subtle px-[18px] py-3"
          >
            <h2 class="m-0 text-[14px] font-bold text-text" id="roles-list-heading">
              {{ 'roles.listTitle' | translate }}
            </h2>
            <span class="text-[12px] text-text-muted" aria-live="polite">
              {{
                'roles.showing' | translate: { shown: visibleRoles().length, total: roles().length }
              }}
            </span>
          </div>

          @if (applications().length > 1) {
            <div
              class="workspace-team-details__tabs"
              role="group"
              [attr.aria-label]="'roles.filterApplication' | translate"
            >
              <button
                type="button"
                class="workspace-team-details__tab"
                [attr.aria-pressed]="applicationFilter() === ''"
                (click)="applicationFilter.set('')"
              >
                {{ 'roles.filterAllApplications' | translate }}
              </button>
              @for (application of applications(); track application.key) {
                <button
                  type="button"
                  class="workspace-team-details__tab"
                  [attr.aria-pressed]="applicationFilter() === application.key"
                  (click)="applicationFilter.set(application.key)"
                >
                  {{ application.label }}
                </button>
              }
            </div>
          }

          <div
            class="flex items-center gap-2.5 border-b-[1.468px] border-border-subtle px-[18px] py-[14px] max-md:flex-wrap max-md:gap-2"
            role="search"
          >
            <input
              type="search"
              class="list-filter-control h-10 min-w-0 flex-1 rounded-lg border-[1.468px] border-border-button bg-surface px-3 text-[13px] text-text outline-none placeholder:text-text-muted max-md:basis-full"
              [value]="search()"
              [placeholder]="'roles.search' | translate"
              [attr.aria-label]="'roles.search' | translate"
              autocomplete="off"
              (input)="search.set($any($event.target).value)"
            />
            <!-- ponytail: wrapper sizes the select; unlayered .field-control forces width:100% -->
            <div class="w-48 shrink-0 max-md:w-full">
              <select
                class="list-filter-control field-control"
                [value]="statusFilter()"
                [attr.aria-label]="'roles.filterStatus' | translate"
                (change)="statusFilter.set($any($event.target).value)"
              >
                <option value="">{{ 'roles.filterAllStatuses' | translate }}</option>
                <option value="active">{{ 'roles.active' | translate }}</option>
                <option value="inactive">{{ 'roles.inactive' | translate }}</option>
              </select>
            </div>
          </div>

          @if (roles().length === 0) {
            <app-empty-state
              [title]="(canManage() ? 'roles.emptyTitle' : 'roles.emptyReadOnly') | translate"
              [detail]="canManage() ? ('roles.emptyBodyManage' | translate) : undefined"
              [actionLabel]="
                canManage() && applications().length > 0 ? ('roles.add' | translate) : undefined
              "
              (action)="openCreate()"
            />
          } @else if (visibleRoles().length === 0) {
            <app-empty-state
              [title]="'roles.noResults' | translate"
              [actionLabel]="'roles.clearFilters' | translate"
              (action)="clearFilters()"
            />
          } @else {
            <div
              class="flex flex-wrap gap-3 border-b-[1.468px] border-border-subtle px-[18px] py-2.5 text-[12px] text-text-muted"
              role="note"
            >
              <span>{{ 'roles.legendOwner' | translate }}</span>
              <span aria-hidden="true">·</span>
              <span>{{ 'roles.legendSystem' | translate }}</span>
              <span aria-hidden="true">·</span>
              <span>{{ 'roles.legendCustom' | translate }}</span>
            </div>
            <div class="list-table-body overflow-x-auto">
              <table class="w-full border-collapse text-start">
                <thead class="bg-table-head">
                  <tr>
                    <th
                      scope="col"
                      class="px-[18px] py-3 text-[11px] font-bold tracking-wide text-text-muted uppercase"
                    >
                      {{ 'roles.colName' | translate }}
                    </th>
                    <th
                      scope="col"
                      class="px-3 py-3 text-[11px] font-bold tracking-wide text-text-muted uppercase"
                    >
                      {{ 'roles.colApplication' | translate }}
                    </th>
                    <th
                      scope="col"
                      class="px-3 py-3 text-[11px] font-bold tracking-wide text-text-muted uppercase"
                    >
                      {{ 'roles.colType' | translate }}
                    </th>
                    <th
                      scope="col"
                      class="px-3 py-3 text-[11px] font-bold tracking-wide text-text-muted uppercase"
                    >
                      {{ 'roles.colStatus' | translate }}
                    </th>
                    <th
                      scope="col"
                      class="px-3 py-3 text-[11px] font-bold tracking-wide text-text-muted uppercase"
                    >
                      {{ 'roles.colPermissions' | translate }}
                    </th>
                    <th
                      scope="col"
                      class="px-3 py-3 text-[11px] font-bold tracking-wide text-text-muted uppercase"
                    >
                      {{ 'roles.colUsers' | translate }}
                    </th>
                    <th
                      scope="col"
                      class="px-[18px] py-3 text-center text-[11px] font-bold tracking-wide text-text-muted uppercase"
                    >
                      {{ 'roles.colActions' | translate }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  @for (role of visibleRoles(); track role.id) {
                    @let name = roleName(role);
                    @let editable = canEditRole(role);
                    <tr
                      class="border-t-[1.468px] border-border-subtle hover:bg-surface-muted/60"
                      [class.bg-surface-muted]="!role.isActive"
                    >
                      <td class="px-[18px] py-[15px]">
                        <div class="flex min-w-0 flex-col gap-0.5">
                          <span class="text-[13px] font-semibold text-text">{{ name }}</span>
                          @if (role.description) {
                            <span class="line-clamp-1 text-[12px] text-text-muted">{{
                              role.description
                            }}</span>
                          }
                        </div>
                      </td>
                      <td class="px-3 py-[15px] text-[13px] text-text">
                        <bdi>{{ appLabel(role.applicationKey) }}</bdi>
                      </td>
                      <td class="px-3 py-[15px]">
                        @if (role.isOwnerRole) {
                          <span
                            class="inline-flex rounded-md bg-primary-light px-2 py-0.5 text-[11px] font-semibold text-info-text"
                            >{{ 'roles.ownerRole' | translate }}</span
                          >
                        } @else if (role.isSystem) {
                          <span
                            class="inline-flex rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-semibold text-text-muted"
                            >{{ 'roles.systemRole' | translate }}</span
                          >
                        } @else {
                          <span
                            class="inline-flex rounded-md border-[1.468px] border-border-button px-2 py-0.5 text-[11px] font-semibold text-text"
                            >{{ 'roles.customRole' | translate }}</span
                          >
                        }
                      </td>
                      <td class="px-3 py-[15px]">
                        <span
                          class="workspace-status-pill"
                          [class.workspace-status-pill--active]="role.isActive"
                          [class.workspace-role-status--inactive]="!role.isActive"
                        >
                          {{ (role.isActive ? 'roles.active' : 'roles.inactive') | translate }}
                        </span>
                      </td>
                      <td class="px-3 py-[15px] text-[13px] text-text-muted">
                        {{ role.permissionKeys.length }}
                      </td>
                      <td
                        class="px-3 py-[15px] text-[13px] text-text-muted"
                        [attr.data-role-users]="role.id"
                      >
                        {{ roleUserCount(role.id) ?? '—' }}
                      </td>
                      <td class="px-[18px] py-[15px] text-center">
                        <button
                          type="button"
                          class="table-row-action-icon"
                          aria-haspopup="dialog"
                          [id]="'role-row-' + role.id"
                          [attr.aria-label]="
                            (editable ? 'roles.manageRoleFor' : 'roles.viewRoleFor')
                              | translate: { name: name }
                          "
                          [attr.title]="
                            (editable ? 'roles.manageRole' : 'roles.viewRole') | translate
                          "
                          (click)="openDetails(role)"
                        >
                          <img
                            class="table-row-action-glyph"
                            src="/images/table-actions/eye.svg"
                            width="16"
                            height="16"
                            alt=""
                          />
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      }
    </div>

    @if (selectedRole(); as role) {
      <app-role-details-dialog
        [role]="role"
        [applicationLabel]="appLabel(role.applicationKey)"
        [applicationModifier]="applicationModifier(role.applicationKey)"
        [catalog]="permissionCatalog()"
        [canManage]="canManage()"
        [canReadMembers]="canReadMembers()"
        [members]="roleMembers()"
        [membersLoading]="membersLoading()"
        [busy]="saving()"
        (closed)="closeDetails()"
        (edit)="openEdit(role)"
        (activate)="setActive(role, true)"
        (deactivate)="deactivateTarget.set(role)"
      />
    }

    @if (formMode(); as mode) {
      <app-role-form-dialog
        [mode]="mode"
        [role]="formRole()"
        [applications]="applications()"
        [initialApplication]="defaultApplication()"
        [catalog]="permissionCatalog()"
        [catalogAvailable]="canReadPermissions()"
        [grantScope]="grantScope()"
        [availableKeys]="formAvailableKeys()"
        [loading]="formLoading()"
        [saving]="saving()"
        [duplicateCode]="formDuplicateCode()"
        (closed)="closeForm()"
        (submitted)="saveForm($event)"
      />
    }

    @if (deactivateTarget(); as role) {
      <app-confirm-dialog
        title="roles.deactivateTitle"
        body="roles.deactivateBody"
        [bodyParams]="{ name: roleName(role) }"
        confirmLabel="roles.details.deactivate"
        cancelLabel="common.cancel"
        busyLabel="roles.deactivating"
        [destructive]="true"
        [busy]="saving()"
        (confirmed)="setActive(role, false)"
        (cancelled)="cancelDeactivate()"
      />
    }
  `,
})
export class RolesPage {
  private readonly globalErrors = inject(GlobalErrorService);
  private readonly rolesService = inject(RolesService);
  private readonly session = inject(SessionStore);
  private readonly applicationLabels = inject(ApplicationLabels);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  private readonly injector = inject(Injector);

  protected readonly applicationModifier = applicationModifier;

  private readonly catalog = rxResource({
    params: () => this.session.currentTenant()?.tenantMembershipId,
    stream: () => this.rolesService.loadRolesAndPermissionCatalog(),
    defaultValue: { roles: [], permissions: [] } as {
      roles: RoleListItem[];
      permissions: PermissionCatalogItem[];
    },
  });

  /** Members, for the users-per-role column (#3248); only for those who may read members. */
  private readonly members = rxResource({
    params: () =>
      this.rolesService.canReadMembers()
        ? this.session.currentTenant()?.tenantMembershipId
        : undefined,
    stream: () => this.rolesService.loadMembers(),
    defaultValue: [] as MemberListItem[],
  });
  private readonly memberCountByRole = computed(() =>
    this.rolesService.countMembersByRole(valueOr(this.members, [] as MemberListItem[])),
  );

  /** The users holding the role; null (shown as "—") without the members permission or while loading. */
  protected roleUserCount(roleId: string): number | null {
    if (!this.canReadMembers() || this.members.status() !== 'resolved') return null;
    return this.memberCountByRole().get(roleId) ?? 0;
  }

  protected readonly roles = computed(() => valueOr(this.catalog, EMPTY_CATALOG).roles);
  protected readonly permissionCatalog = computed(
    () => valueOr(this.catalog, EMPTY_CATALOG).permissions,
  );
  protected readonly initialLoading = computed(() => this.catalog.status() === 'loading');
  protected readonly loadFailed = computed(() => this.catalog.status() === 'error');
  /** A refusal: say so instead of offering a retry that can only be refused again. */
  protected readonly loadDenied = computed(() => failureStatus(this.catalog.error()) === 403);

  protected readonly canManage = computed(() => this.rolesService.canManageRoles());
  protected readonly canReadMembers = computed(() => this.rolesService.canReadMembers());
  protected readonly canReadPermissions = computed(() => this.rolesService.canReadPermissions());

  /** Filters apply immediately on change. */
  protected readonly search = signal('');
  protected readonly applicationFilter = signal('');
  protected readonly statusFilter = signal<StatusFilter>('');

  protected readonly notice = signal<RoleNotice | null>(null);
  protected readonly saving = signal(false);

  private readonly selectedId = signal<string | null>(null);
  protected readonly roleMembers = signal<MemberListItem[]>([]);
  protected readonly membersLoading = signal(false);

  protected readonly formMode = signal<RoleFormMode | null>(null);
  protected readonly formRole = signal<RoleListItem | null>(null);
  protected readonly formAvailableKeys = signal<string[] | null>(null);
  protected readonly formLoading = signal(false);
  protected readonly grantScope = signal<RoleGrantScope | null>(null);

  protected readonly deactivateTarget = signal<RoleListItem | null>(null);

  protected readonly selectedRole = computed(() => {
    const id = this.selectedId();
    return id ? (this.roles().find((role) => role.id === id) ?? null) : null;
  });

  protected readonly applications = computed<RoleApplicationOption[]>(() => {
    const fromRoles = this.roles().map((role) => role.applicationKey);
    const keys =
      fromRoles.length > 0
        ? fromRoles
        : (this.session.current()?.availableApplications ?? []).map((app) => app.key);
    return [...new Set(keys)]
      .map((key) => ({ key, label: this.appLabel(key) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  });

  protected readonly inactiveCount = computed(
    () => this.roles().filter((role) => !role.isActive).length,
  );

  protected readonly roleStats = computed((): ListStatCard[] => {
    this.language.current();
    const rows = this.roles();
    const active = rows.filter((role) => role.isActive).length;
    const inactive = rows.length - active;
    return [
      {
        label: this.translate.instant('roles.stats.total'),
        value: rows.length,
        accent: '#2b5bf9',
        icon: 'values',
      },
      {
        label: this.translate.instant('roles.stats.applications'),
        value: this.applications().length,
        accent: '#1e00b0',
        icon: 'apps',
      },
      {
        label: this.translate.instant('roles.stats.active'),
        value: active,
        accent: '#0fbc15',
        icon: 'active',
      },
      {
        label: this.translate.instant('roles.stats.inactive'),
        value: inactive,
        accent: '#f57c00',
        icon: 'warning',
        valueTone: inactive > 0 ? 'danger' : 'default',
      },
    ];
  });

  protected readonly defaultApplication = computed(() => {
    const filter = this.applicationFilter();
    if (filter) {
      return filter;
    }
    const options = this.applications();
    return options.length === 1 ? options[0].key : '';
  });

  protected readonly visibleRoles = computed(() => {
    const term = this.search().trim().toLowerCase();
    const application = this.applicationFilter();
    const status = this.statusFilter();

    return this.roles()
      .filter((role) => {
        if (application && role.applicationKey !== application) {
          return false;
        }
        if (status === 'active' && !role.isActive) {
          return false;
        }
        if (status === 'inactive' && role.isActive) {
          return false;
        }
        if (!term) {
          return true;
        }
        return [
          role.code,
          role.nameAr,
          role.nameEn,
          role.description,
          this.appLabel(role.applicationKey),
        ].some((value) => (value ?? '').toLowerCase().includes(term));
      })
      .sort(
        (a, b) =>
          this.appLabel(a.applicationKey).localeCompare(this.appLabel(b.applicationKey)) ||
          Number(b.isOwnerRole) - Number(a.isOwnerRole) ||
          Number(b.isSystem) - Number(a.isSystem) ||
          Number(b.isActive) - Number(a.isActive) ||
          this.roleName(a).localeCompare(this.roleName(b)),
      );
  });

  protected reload(): void {
    this.catalog.reload();
  }

  protected clearFilters(): void {
    this.search.set('');
    this.applicationFilter.set('');
    this.statusFilter.set('');
  }

  protected appLabel(applicationKey: string): string {
    return (
      this.applicationLabels.label(applicationKey) ||
      this.language.labelOr(`roles.apps.${applicationKey}`, applicationKey)
    );
  }

  protected roleName(role: RoleListItem): string {
    return this.language.pick(role.nameAr, role.nameEn) || role.code;
  }

  protected canEditRole(role: RoleListItem): boolean {
    return this.canManage() && !this.rolesService.isProtected(role);
  }

  protected openDetails(role: RoleListItem): void {
    this.selectedId.set(role.id);
    void this.loadRoleMembers(role.id);
  }

  protected closeDetails(): void {
    const id = this.selectedId();
    this.selectedId.set(null);
    this.roleMembers.set([]);
    if (id) {
      afterNextRender(() => document.getElementById(`role-card-${id}`)?.focus(), {
        injector: this.injector,
      });
    }
  }

  protected async openCreate(): Promise<void> {
    if (!this.canManage()) {
      return;
    }
    this.notice.set(null);
    this.formRole.set(null);
    this.formAvailableKeys.set(null);
    this.grantScope.set(null);
    this.formMode.set('create');
    this.formLoading.set(true);
    const scope = await this.loadGrantScope();
    this.formLoading.set(false);
    if (!scope) {
      this.formMode.set(null);
    }
  }

  protected async openEdit(role: RoleListItem): Promise<void> {
    if (!this.canEditRole(role)) {
      return;
    }
    this.notice.set(null);
    this.formRole.set(role);
    this.formAvailableKeys.set(null);
    this.grantScope.set(null);
    this.formMode.set('edit');
    this.formLoading.set(true);
    try {
      const [permissions, scope] = await Promise.all([
        firstValueFrom(this.rolesService.rolePermissions(role.id)),
        this.loadGrantScope(),
      ]);
      if (!scope) {
        this.closeFormState();
        return;
      }
      this.formAvailableKeys.set(permissions.availablePermissionKeys);
    } catch {
      this.closeFormState();
    } finally {
      this.formLoading.set(false);
    }
  }

  protected closeForm(): void {
    if (this.saving()) {
      return;
    }
    this.closeFormState();
  }

  /** The role code the server refused as already used — shown under the field, not on the banner. */
  protected readonly formDuplicateCode = signal<string | null>(null);

  protected async saveForm(result: RoleFormResult): Promise<void> {
    const mode = this.formMode();
    if (!mode || this.saving() || !this.canManage()) {
      return;
    }

    this.saving.set(true);
    this.formDuplicateCode.set(null);
    let metadataSaved = false;
    try {
      if (mode === 'create') {
        const created = await firstValueFrom(
          this.rolesService.createRole({
            applicationKey: result.applicationKey,
            code: result.code,
            nameAr: result.nameAr,
            nameEn: result.nameEn,
            description: result.description,
            permissionKeys: result.permissionKeys,
          }),
        );
        this.finishForm({ key: 'roles.notice.created', name: this.roleName(created) });
        return;
      }

      const role = this.formRole();
      if (!role) {
        return;
      }
      if (!result.metadataChanged && !result.permissionsChanged) {
        this.closeFormState();
        return;
      }
      if (result.metadataChanged) {
        await firstValueFrom(
          this.rolesService.updateRole(role.id, {
            nameAr: result.nameAr,
            nameEn: result.nameEn,
            description: result.description,
            isActive: role.isActive,
          }),
        );
        metadataSaved = true;
      }
      if (result.permissionsChanged) {
        await firstValueFrom(this.rolesService.setRolePermissions(role.id, result.permissionKeys));
      }
      this.finishForm({
        key: 'roles.notice.updated',
        name: this.language.pick(result.nameAr, result.nameEn),
      });
    } catch (error: unknown) {
      if (metadataSaved) {
        this.catalog.reload();
      }
      if (mode === 'create' && (error as BroochError | null)?.code === 'Role.CodeAlreadyExists') {
        // Said under the Role code field instead, where it can be fixed.
        this.globalErrors.clear();
        this.formDuplicateCode.set(result.code);
      }
    } finally {
      this.saving.set(false);
    }
  }

  protected cancelDeactivate(): void {
    if (this.saving()) {
      return;
    }
    this.deactivateTarget.set(null);
  }

  protected async setActive(role: RoleListItem, isActive: boolean): Promise<void> {
    if (!this.canEditRole(role) || this.saving() || role.isActive === isActive) {
      return;
    }
    this.saving.set(true);
    try {
      await firstValueFrom(
        this.rolesService.updateRole(role.id, {
          nameAr: role.nameAr,
          nameEn: role.nameEn,
          description: role.description,
          isActive,
        }),
      );
      this.deactivateTarget.set(null);
      this.notice.set({
        key: isActive ? 'roles.notice.activated' : 'roles.notice.deactivated',
        name: this.roleName(role),
      });
      this.catalog.reload();
    } catch {
      this.deactivateTarget.set(null);
    } finally {
      this.saving.set(false);
    }
  }

  private finishForm(notice: RoleNotice): void {
    this.closeFormState();
    this.notice.set(notice);
    this.catalog.reload();
  }

  private closeFormState(): void {
    this.formMode.set(null);
    this.formRole.set(null);
    this.formAvailableKeys.set(null);
    this.grantScope.set(null);
  }

  private async loadGrantScope(): Promise<RoleGrantScope | null> {
    try {
      const scope = await firstValueFrom(this.rolesService.loadGrantScope());
      this.grantScope.set(scope);
      return scope;
    } catch {
      return null;
    }
  }

  private async loadRoleMembers(roleId: string): Promise<void> {
    this.roleMembers.set([]);
    if (!this.canReadMembers()) {
      return;
    }
    this.membersLoading.set(true);
    try {
      const [holders, members] = await Promise.all([
        firstValueFrom(this.rolesService.roleMemberships(roleId)),
        firstValueFrom(this.rolesService.loadMembers()),
      ]);
      if (this.selectedId() !== roleId) {
        return;
      }
      const ids = new Set(holders.tenantMembershipIds);
      this.roleMembers.set(
        members
          .filter((member) => ids.has(member.tenantMembershipId))
          .sort((a, b) =>
            this.language
              .pick(a.arabicName, a.englishName)
              .localeCompare(this.language.pick(b.arabicName, b.englishName)),
          ),
      );
    } catch {
      this.roleMembers.set([]);
    } finally {
      if (this.selectedId() === roleId) {
        this.membersLoading.set(false);
      }
    }
  }
}
