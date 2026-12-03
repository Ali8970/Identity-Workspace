import { describe, expect, it } from 'vitest';
import {
  permissionActionLabel,
  permissionDisplayLabel,
  permissionGroupLabel,
  permissionScopeLabel,
  type PermissionLabelSource,
} from './permission-label';

function language(
  dict: Record<string, string> = {},
  lang: 'en' | 'ar' = 'en',
): PermissionLabelSource {
  return {
    pick: (ar, en) => (lang === 'ar' ? ar || en || '' : en || ar || ''),
    labelOr: (key, fallback) => (Object.hasOwn(dict, key) ? dict[key] : fallback),
  };
}

const catalogue: Record<string, string> = {
  'roles.perm.action.manage': 'Manage',
  'roles.perm.action.view': 'View',
  'roles.perm.action.all': 'All records',
  'roles.perm.action.read': 'Read',
  'permissions.groups.leads': 'Leads',
  'permissions.groups.roles': 'Roles',
  'permissions.groups.activities': 'Activities',
};

describe('permissionDisplayLabel', () => {
  const labels = language(catalogue);

  it('uses a catalogue name that is real copy', () => {
    expect(
      permissionDisplayLabel(labels, 'crm.leads.edit', {
        nameAr: 'تعديل العملاء المحتملين',
        nameEn: 'Edit leads',
      }),
    ).toBe('Edit leads');
  });

  it('does not treat a permission code stored as the name as copy', () => {
    expect(
      permissionDisplayLabel(labels, 'crm.leads.manage', {
        nameAr: 'crm.leads.manage',
        nameEn: 'crm.leads.manage',
        resource: 'leads',
        action: 'manage',
      }),
    ).toBe('Manage — Leads');
  });

  it('composes a label from a bare key', () => {
    expect(permissionDisplayLabel(labels, 'crm.leads.view.all')).toBe('View · All records — Leads');
    expect(permissionDisplayLabel(labels, 'identity.roles.read')).toBe('Read — Roles');
    expect(permissionDisplayLabel(labels, 'activity.activities.manage')).toBe(
      'Manage — Activities',
    );
  });

  it('humanizes tokens that have no catalogue entry', () => {
    expect(permissionDisplayLabel(labels, 'crm.nurturePool.watchReport')).toBe(
      'Watch report — Nurture pool',
    );
  });

  it('follows the active language for catalogue names', () => {
    expect(
      permissionDisplayLabel(language(catalogue, 'ar'), 'crm.leads.edit', {
        nameAr: 'تعديل العملاء المحتملين',
        nameEn: 'Edit leads',
      }),
    ).toBe('تعديل العملاء المحتملين');
  });

  it('translates action segments from the group catalogue when the action map has no entry', () => {
    const arabic = language(
      {
        'roles.perm.action.manage': 'إدارة',
        'roles.perm.action.edit': 'تعديل',
        'roles.perm.action.stage': 'المرحلة',
        'permissions.groups.units': 'الوحدات',
        'permissions.groups.certificates': 'الشهادات',
        'permissions.groups.filestorage': 'تخزين الملفات',
      },
      'ar',
    );

    expect(permissionActionLabel(arabic, 'crm.projects.manage.units')).toBe('إدارة · الوحدات');
    expect(permissionActionLabel(arabic, 'crm.projects.certificates')).toBe('الشهادات');
    expect(permissionActionLabel(arabic, 'crm.opportunities.edit.stage')).toBe('تعديل · المرحلة');
    expect(permissionScopeLabel(arabic, 'filestorage')).toBe('تخزين الملفات');
  });
});

describe('permissionGroupLabel', () => {
  const arabic = language(
    {
      'permissions.groups.commissions.admin': 'إدارة العمولات',
      'permissions.groups.commissions.reports': 'تقارير العمولة',
      'permissions.groups.projectSummary': 'ملخص المشاريع',
      'permissions.groups.leads': 'العملاء المحتملون',
      'permissions.groups.sal': 'العملاء المقبولون للمبيعات',
      'permissions.groups.full_project': 'التفاصيل الكاملة للمشروع',
      'roles.perm.action.view': 'عرض',
      'roles.perm.action.access': 'الدخول',
    },
    'ar',
  );

  it('uses the whole dotted group when the catalogue names it', () => {
    expect(permissionGroupLabel(arabic, 'commissions.admin')).toBe('إدارة العمولات');
  });

  it('names the longest known prefix, then each other segment as a group or an action', () => {
    expect(permissionGroupLabel(arabic, 'commissions.reports.projectSummary')).toBe(
      'تقارير العمولة · ملخص المشاريع',
    );
    expect(permissionGroupLabel(arabic, 'leads.view')).toBe('العملاء المحتملون · عرض');
    expect(permissionGroupLabel(arabic, 'sal.view')).toBe('العملاء المقبولون للمبيعات · عرض');
  });

  it('labels a key whose catalogue name is the key from its resource and action', () => {
    expect(
      permissionDisplayLabel(arabic, 'developer_portal.full_project.view', {
        nameAr: 'developer_portal.full_project.view',
        nameEn: 'developer_portal.full_project.view',
        resource: 'full_project',
        action: 'view',
      }),
    ).toBe('عرض — التفاصيل الكاملة للمشروع');
  });

  it('humanizes only tokens neither map has', () => {
    expect(permissionGroupLabel(language({}), 'nurturePool.matchReport')).toBe(
      'Nurture pool · Match report',
    );
  });
});
