import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { SessionStore } from '../core/auth/session.store';
import { OnboardingPage } from './onboarding/pages/onboarding/onboarding.page';
import { AccountPage } from './workspace/pages/account/account.page';
import { MembersPage } from './workspace/pages/members/members.page';
import { MyAccessPage } from './workspace/pages/my-access/my-access.page';
import { RolesPage } from './workspace/pages/roles/roles.page';
import { SubscriptionPage } from './workspace/pages/subscription/subscription.page';
import { TeamsPage } from './workspace/pages/teams/teams.page';

/**
 * ACC-011 (#3115): a page whose data fails to load must show its error panel — never stay on
 * the skeleton. A refusal (403) says the user has no access and offers no retry; any other
 * failure offers "Try again". Real feature services and HTTP clients; only the session is a
 * stand-in, so the pages have a current company to load for.
 */

interface Case {
  name: string;
  component: Type<unknown>;
  /** The request whose failure the page must survive (path after `/api/v1`). */
  failing: string;
  step?: 'company' | 'package';
  /** The page's own key prefix for the failure copy, when it is not the shared `common`. */
  copy?: string;
}

const CASES: Case[] = [
  { name: 'Members', component: MembersPage, failing: '/memberships' },
  { name: 'Roles', component: RolesPage, failing: '/roles' },
  { name: 'Teams', component: TeamsPage, failing: '/teams/tree' },
  { name: 'My access', component: MyAccessPage, failing: '/me/access' },
  { name: 'Account', component: AccountPage, failing: '/me/sessions' },
  {
    name: 'Subscription',
    component: SubscriptionPage,
    failing: '/subscriptions/current',
    copy: 'subscription',
  },
  { name: 'Onboarding company', component: OnboardingPage, failing: '/tenant', step: 'company' },
  {
    name: 'Onboarding package',
    component: OnboardingPage,
    failing: '/subscriptions/available-packages',
    step: 'package',
  },
];

/** Successful answers for the other requests a page makes while loading. */
function successFor(path: string): unknown {
  if (path === '/me/access') return { isOwner: true, roles: [] };
  if (path === '/tenant') return { onboardingCompleted: false, onboardingState: 'Registered' };
  if (path === '/subscriptions/current') {
    return { hasActiveSubscription: false, pendingOperation: null, subscription: null };
  }
  return [];
}

function sessionDouble() {
  const tenant = {
    tenantMembershipId: 'membership-1',
    tenantId: 'tenant-1',
    name: 'Brooch Studio',
  };
  const user = {
    user: { email: 'owner@brooch.example', nameEn: 'Owner', nameAr: 'المالك' },
    currentTenant: tenant,
    permissions: [],
    availableApplications: [],
  };
  return {
    current: signal(user),
    currentTenant: signal(tenant),
    companies: signal([]),
    currentCompany: signal(null),
    onboardingCompleted: signal(false),
    hasPermission: () => true,
    markOnboardingComplete: () => undefined,
  };
}

async function render(testCase: Case, failure: 403 | 500) {
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideRouter([]),
      provideTranslateService({ lang: 'en', fallbackLang: 'en' }),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: SessionStore, useValue: sessionDouble() },
      {
        provide: ActivatedRoute,
        useValue: {
          snapshot: {
            data: { step: testCase.step ?? 'company' },
            queryParamMap: convertToParamMap({}),
          },
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(testCase.component);
  const http = TestBed.inject(HttpTestingController);
  let failed = 0;
  // Answer requests as they are issued (some pages chain them) until none is left.
  for (let round = 0; round < 6; round++) {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    for (const request of http.match(() => true)) {
      // A sibling of a failed call in a forkJoin is cancelled; there is nothing to answer.
      if (request.cancelled) continue;
      const path = new URL(request.request.url).pathname.replace('/api/v1', '');
      if (path === testCase.failing) {
        failed += 1;
        request.flush(
          { status: failure, code: failure === 403 ? 'Auth.Forbidden' : 'Server.Error' },
          { status: failure, statusText: 'Failed' },
        );
      } else {
        request.flush({ statusCode: 200, message: 'OK', data: successFor(path) });
      }
    }
  }
  await fixture.whenStable();
  fixture.detectChanges();
  expect(failed, `${testCase.failing} was requested`).toBeGreaterThan(0);
  return fixture.nativeElement as HTMLElement;
}

describe('load failure shows the error panel (ACC-011)', () => {
  for (const testCase of CASES) {
    it(`${testCase.name}: a server error offers "Try again" instead of a stuck skeleton`, async () => {
      const element = await render(testCase, 500);

      const panel = element.querySelector('app-error-panel');
      expect(panel, 'error panel').not.toBeNull();
      expect(panel?.textContent).toContain(`${testCase.copy ?? 'common'}.loadFailed`);
      expect(panel?.querySelector('button')?.textContent).toContain('common.retry');
      expect(element.querySelector('.ui-skeleton')).toBeNull();
      // No stat cards: zeros shown for data that never arrived would read as facts.
      expect(element.querySelector('app-list-stats'), 'stat cards').toBeNull();
    });

    it(`${testCase.name}: a refusal (403) says there is no access, with no retry`, async () => {
      const element = await render(testCase, 403);

      const panel = element.querySelector('app-error-panel');
      expect(panel, 'error panel').not.toBeNull();
      expect(panel?.textContent).toContain(`${testCase.copy ?? 'common'}.noAccess`);
      expect(panel?.querySelector('button')).toBeNull();
      expect(element.querySelector('.ui-skeleton')).toBeNull();
      // No stat cards: zeros shown for data that never arrived would read as facts.
      expect(element.querySelector('app-list-stats'), 'stat cards').toBeNull();
    });
  }
});
