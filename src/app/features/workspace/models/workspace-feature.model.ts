/** Re-export wire DTOs for workspace feature pages. */
export type {
  AddMemberRequest,
  AddMemberResult,
  AddTeamMemberRequest,
  CreateRoleRequest,
  CreateTeamRequest,
  MemberListItem,
  MemberRolesDto,
  MyAccessResponse,
  MyAccessRoleDto,
  MyAccessTeamDto,
  PermissionCatalogItem,
  ResendActivationResult,
  RoleListItem,
  RoleMembershipsDto,
  RolePermissionsDto,
  SessionDto,
  SetTeamManagerRequest,
  TeamDetailDto,
  TeamListItem,
  TeamMembershipDdlItem,
  TeamNode,
  TenantDto,
  UpdateRoleRequest,
  UpdateTeamRequest,
} from '../../../models/workspace.model';

export interface AddMemberFormValue {
  email: string;
  arabicName: string;
  englishName: string;
  applicationKeys: string[];
  roleIds: string[];
  teamIds: string[];
}

/**
 * How starting a purchase from the Subscription pages ended: the page is being left (for the
 * card step, or a reload once a free purchase activated), or the server refused it with a code.
 */
export type SubscriptionPurchaseStart =
  | { readonly kind: 'leaving' }
  | { readonly kind: 'refused'; readonly code: string | null };

/**
 * What the renewal panel shows, from the server's flags: a purchase to finish, the preview
 * loading or failed, a renewal open now or later, or why there is none.
 */
export type RenewalPanelState =
  | 'pending'
  | 'loading'
  | 'failed'
  | 'open'
  | 'notYet'
  | 'trial'
  | 'permanent'
  | 'inactive'
  | 'blocked';
