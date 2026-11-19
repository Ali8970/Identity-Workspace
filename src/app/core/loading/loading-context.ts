import { HttpContextToken } from '@angular/common/http';

/**
 * Keeps a request out of the global loading indicator — background refreshes and
 * silent probes should not flicker the bar while the user is reading the page.
 */
export const SKIP_LOADING = new HttpContextToken<boolean>(() => false);

/**
 * Keeps a write from raising the click guard while it still shows the bar (an upload the user keeps
 * filling the form beside).
 */
export const SKIP_BLOCKING = new HttpContextToken<boolean>(() => false);
