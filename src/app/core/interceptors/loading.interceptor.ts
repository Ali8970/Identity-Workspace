import { HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
import { HttpActivityService } from '../loading/http-activity.service';
import { SKIP_BLOCKING, SKIP_LOADING } from '../loading/loading-context';

/** A write the page must not take clicks during (reads never block). */
function isBlocking(req: HttpRequest<unknown>): boolean {
  const read = req.method === 'GET' || req.method === 'HEAD';
  return !read && !req.context.get(SKIP_BLOCKING);
}

/**
 * Feeds every API call into the global loading bar; a write also raises the click guard until it
 * settles. Assets and i18n bundles are not work the user is waiting on, so they stay out.
 */
export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.includes('/api/') || req.context.get(SKIP_LOADING)) {
    return next(req);
  }

  const activity = inject(HttpActivityService);
  const options = { blocking: isBlocking(req) };
  activity.begin(options);

  // finalize() also fires on unsubscribe, so cancelled requests release the count.
  return next(req).pipe(finalize(() => activity.end(options)));
};
