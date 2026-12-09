import { Routes } from '@angular/router';
import { environment } from '../environments/environment';
import {
  authGuard,
  guestGuard,
  onboardingCompleteGuard,
  onboardingGuard,
  tenantSelectionGuard,
} from './core/guards/auth.guards';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/pages/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/pages/register/register.page').then((m) => m.RegisterPage),
  },
  {
    path: 'forgot-password',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/pages/forgot-password/forgot-password.page').then(
        (m) => m.ForgotPasswordPage,
      ),
  },
  {
    path: 'reset-password',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/pages/reset-password/reset-password.page').then(
        (m) => m.ResetPasswordPage,
      ),
  },
  {
    path: 'set-password',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/pages/set-password/set-password.page').then((m) => m.SetPasswordPage),
  },
  {
    path: 'select-company',
    canActivate: [tenantSelectionGuard],
    loadComponent: () =>
      import('./features/auth/pages/select-company/select-company.page').then(
        (m) => m.SelectCompanyPage,
      ),
  },
  {
    path: 'onboarding/company',
    canActivate: [authGuard, onboardingCompleteGuard],
    data: { step: 'company' },
    loadComponent: () =>
      import('./features/onboarding/pages/onboarding/onboarding.page').then(
        (m) => m.OnboardingPage,
      ),
  },
  {
    path: 'onboarding/package',
    canActivate: [authGuard, onboardingCompleteGuard],
    data: { step: 'package' },
    loadComponent: () =>
      import('./features/onboarding/pages/onboarding/onboarding.page').then(
        (m) => m.OnboardingPage,
      ),
  },
  {
    // The card step of a paid purchase. Still behind onboardingCompleteGuard: nothing has been
    // charged yet, so a tenant that already subscribed has no business here.
    path: 'onboarding/payment',
    canActivate: [authGuard, onboardingCompleteGuard],
    loadComponent: () =>
      import('./features/onboarding/pages/payment/payment.page').then((m) => m.PaymentPage),
  },
  {
    // The card step of a renewal or a package change started on the Subscription page. Not
    // behind onboardingCompleteGuard: the company is already subscribed, which is the point.
    path: 'subscription/payment',
    canActivate: [authGuard],
    data: { flow: 'subscription' },
    loadComponent: () =>
      import('./features/onboarding/pages/payment/payment.page').then((m) => m.PaymentPage),
  },
  // Payment results — the four paths the backend builds its callbacks against. Deliberately
  // OUTSIDE onboardingCompleteGuard: a verified payment flips the tenant to active, and that
  // guard would bounce the payer away from their own result.
  ...['payment-return', 'payment-processing', 'payment-done', 'payment-failed'].map((path) => ({
    path: `onboarding/${path}`,
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/onboarding/pages/payment-result/payment-result.page').then(
        (m) => m.PaymentResultPage,
      ),
  })),
  {
    path: 'access-denied',
    loadComponent: () =>
      import('./features/auth/pages/access-denied/access-denied.page').then(
        (m) => m.AccessDeniedPage,
      ),
  },
  {
    path: 'denied',
    loadComponent: () =>
      import('./features/auth/pages/denied/denied.page').then((m) => m.DeniedPage),
  },
  {
    path: 'session-expired',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/pages/session-expired/session-expired.page').then(
        (m) => m.SessionExpiredPage,
      ),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./shared/layouts/shell-layout').then((m) => m.ShellLayout),
    children: [
      {
        path: '',
        canActivate: [onboardingGuard],
        children: [
          {
            path: '',
            pathMatch: 'full',
            loadComponent: () =>
              import('./features/workspace/pages/applications/applications.page').then(
                (m) => m.ApplicationsPage,
              ),
          },
          {
            path: 'applications',
            loadComponent: () =>
              import('./features/workspace/pages/applications/applications.page').then(
                (m) => m.ApplicationsPage,
              ),
          },
          {
            // Marketplace demo (M0, mock data). Off in production builds; see docs/marketplace.
            path: 'marketplace',
            canMatch: [() => environment.marketplaceDemo],
            loadChildren: () =>
              import('./features/marketplace/marketplace.routes').then((m) => m.MARKETPLACE_ROUTES),
          },
          {
            path: 'members',
            loadComponent: () =>
              import('./features/workspace/pages/members/members.page').then((m) => m.MembersPage),
          },
          {
            path: 'roles',
            loadComponent: () =>
              import('./features/workspace/pages/roles/roles.page').then((m) => m.RolesPage),
          },
          {
            path: 'teams',
            loadComponent: () =>
              import('./features/workspace/pages/teams/teams.page').then((m) => m.TeamsPage),
          },
          {
            path: 'my-access',
            loadComponent: () =>
              import('./features/workspace/pages/my-access/my-access.page').then(
                (m) => m.MyAccessPage,
              ),
          },
          {
            path: 'subscription',
            loadComponent: () =>
              import('./features/workspace/pages/subscription/subscription.page').then(
                (m) => m.SubscriptionPage,
              ),
          },
          {
            path: 'subscription/packages',
            loadComponent: () =>
              import('./features/workspace/pages/subscription-packages/subscription-packages.page').then(
                (m) => m.SubscriptionPackagesPage,
              ),
          },
          {
            path: 'account',
            loadComponent: () =>
              import('./features/workspace/pages/account/account.page').then((m) => m.AccountPage),
          },
        ],
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
