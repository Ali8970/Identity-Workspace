import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Routes } from '@angular/router';
import { MARKETPLACE_API } from './data/marketplace-api';
import { MockMarketplaceApi, parseScenario } from './data/mock-marketplace-api';
import { MarketplaceStore } from './services/marketplace.store';

/**
 * Applies a `?demo=` failure scenario to the mock backend on entry. Always lets the
 * navigation through — this is a demo hook, not an access check (routes are never gated by
 * permission in this app).
 */
const applyDemoScenario: CanActivateFn = (route: ActivatedRouteSnapshot) => {
  const api = inject(MARKETPLACE_API);
  const scenario = parseScenario(route.queryParamMap.get('demo'));
  if (scenario && api instanceof MockMarketplaceApi) {
    api.applyScenario(scenario);
  }
  return true;
};

/**
 * `/marketplace`, `/marketplace/installed`, `/marketplace/:slug`.
 *
 * The API and store are provided here, so they live while the user moves between these pages
 * and none of it reaches the initial bundle. M1 swaps `MockMarketplaceApi` for the HTTP one.
 */
export const MARKETPLACE_ROUTES: Routes = [
  {
    path: '',
    providers: [
      MockMarketplaceApi,
      { provide: MARKETPLACE_API, useExisting: MockMarketplaceApi },
      MarketplaceStore,
    ],
    canActivate: [applyDemoScenario],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./pages/marketplace/marketplace.page').then((m) => m.MarketplacePage),
      },
      {
        // Declared before `:slug` so it is never read as a listing.
        path: 'installed',
        loadComponent: () =>
          import('./pages/installed/installed.page').then((m) => m.InstalledPage),
      },
      {
        path: ':slug',
        loadComponent: () =>
          import('./pages/listing-details/listing-details.page').then((m) => m.ListingDetailsPage),
      },
    ],
  },
];
