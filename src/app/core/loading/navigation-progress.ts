import { inject } from '@angular/core';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
} from '@angular/router';
import { HttpActivityService } from './http-activity.service';

/**
 * Shows the loading bar while a navigation runs: a page's code downloading on its first visit, or a
 * guard waiting. Instant navigations never reach the bar's appear delay. Call from an app initializer.
 */
export function trackNavigationProgress(): void {
  const router = inject(Router);
  const activity = inject(HttpActivityService);
  let running = false;

  router.events.subscribe((event) => {
    if (event instanceof NavigationStart) {
      if (!running) activity.begin();
      running = true;
    } else if (
      event instanceof NavigationEnd ||
      event instanceof NavigationCancel ||
      event instanceof NavigationError
    ) {
      if (running) activity.end();
      running = false;
    }
  });
}
