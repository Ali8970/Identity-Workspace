export type ShellNavIcon =
  | 'applications'
  | 'marketplace'
  | 'members'
  | 'roles'
  | 'teams'
  | 'my-access'
  | 'subscription'
  | 'account';

export interface ShellNavItem {
  route: string;
  labelKey: string;
  icon: ShellNavIcon;
}

export interface ShellNavGroup {
  labelKey: string;
  items: ShellNavItem[];
}
