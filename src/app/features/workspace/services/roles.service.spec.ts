import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RolesService } from './roles.service';
import { MembersApi, PermissionsApi, RolesApi } from '../../../core/api/workspace-api.service';
import { MeApi } from '../../../core/auth/me-api.service';
import { SessionStore } from '../../../core/auth/session.store';
import type { MemberListItem } from '../models/workspace-feature.model';

const member = (id: string, roleIds: string[]): MemberListItem =>
  ({
    tenantMembershipId: id,
    roles: roleIds.map((roleId) => ({ roleId, code: roleId, nameAr: '', nameEn: '' })),
  }) as MemberListItem;

/** #3248: the roles list shows how many users hold each role. */
describe('RolesService.countMembersByRole', () => {
  function service(): RolesService {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        RolesService,
        { provide: RolesApi, useValue: {} },
        { provide: PermissionsApi, useValue: {} },
        { provide: MembersApi, useValue: {} },
        { provide: MeApi, useValue: {} },
        { provide: SessionStore, useValue: {} },
      ],
    });
    return TestBed.inject(RolesService);
  }

  it('counts each member once per role it holds', () => {
    const counts = service().countMembersByRole([
      member('m-1', ['sales', 'marketing']),
      member('m-2', ['sales']),
      member('m-3', ['sales', 'sales']),
    ]);
    expect(counts.get('sales')).toBe(3);
    expect(counts.get('marketing')).toBe(1);
    expect(counts.get('owner')).toBeUndefined();
  });

  it('is empty without members', () => {
    expect(service().countMembersByRole([]).size).toBe(0);
  });
});
