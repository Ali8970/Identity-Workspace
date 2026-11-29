import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { SessionStore } from '../../../../core/auth/session.store';
import { MembersPage } from './members.page';

const member = (email: string, membership: string, user: string, isOwner = false) => ({
  tenantMembershipId: email,
  userId: email,
  email,
  arabicName: email,
  englishName: email,
  tenantMembershipStatus: membership,
  userStatus: user,
  isOwner,
  isPrimary: isOwner,
  jobTitle: null,
  roles: [],
  applicationKeys: [],
});

/** #3138 (pending invitees shown as Active) and #3119 (removed member keeps its actions). */
describe('Members — status of invited and removed people', () => {
  async function render() {
    const tenant = { tenantMembershipId: 'm-1', tenantId: 't-1', name: 'Brooch Studio' };
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideTranslateService({ lang: 'en', fallbackLang: 'en' }),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: SessionStore,
          useValue: {
            current: signal({ currentTenant: tenant, permissions: [], availableApplications: [] }),
            currentTenant: signal(tenant),
            hasPermission: () => true,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(MembersPage);
    const http = TestBed.inject(HttpTestingController);
    for (let round = 0; round < 4; round++) {
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve));
      for (const request of http.match(() => true)) {
        if (request.cancelled) continue;
        const path = new URL(request.request.url).pathname.replace('/api/v1', '');
        const data =
          path === '/memberships'
            ? [
                member('owner@x.test', 'Active', 'Active', true),
                member('invited@x.test', 'Active', 'PendingActivation'),
                member('removed@x.test', 'Removed', 'PendingActivation'),
              ]
            : path === '/me/access'
              ? { isOwner: true, roles: [] }
              : [];
        request.flush({ statusCode: 200, message: 'OK', data });
      }
    }
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const row = (root: HTMLElement, email: string) =>
    [...root.querySelectorAll('tbody tr')].find((tr) => tr.textContent?.includes(email))!;
  const card = (root: HTMLElement, key: string) =>
    [...root.querySelectorAll('app-metric-card')]
      .find((el) => el.textContent?.includes(key))!
      .textContent!.replace(key, '')
      .trim();

  it('shows an invitee who has not set a password as pending, not active', async () => {
    const root = await render();
    expect(row(root, 'invited@x.test').textContent).toContain('members.status.PendingActivation');
    expect(row(root, 'invited@x.test').textContent).not.toContain('members.status.Active');
    expect(row(root, 'owner@x.test').textContent).toContain('members.status.Active');
  });

  it('counts Active and Pending activation without overlap', async () => {
    const root = await render();
    expect(card(root, 'members.stats.active')).toBe('1');
    expect(card(root, 'members.stats.pending')).toBe('1');
  });

  it('offers no resend and no remove for someone already removed', async () => {
    const root = await render();
    const removed = row(root, 'removed@x.test');
    const labels = [...removed.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'));
    expect(labels.some((label) => label?.includes('members.resendFor'))).toBe(false);
    expect(labels.some((label) => label?.includes('members.removeFor'))).toBe(false);
    expect(removed.textContent).toContain('members.status.Removed');
    const invited = [...row(root, 'invited@x.test').querySelectorAll('button')].map((b) =>
      b.getAttribute('aria-label'),
    );
    expect(invited.some((label) => label?.includes('members.resendFor'))).toBe(true);
  });
});
