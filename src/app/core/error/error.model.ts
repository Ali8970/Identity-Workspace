export interface FieldValidationError {
  code: string;
  message: string;
}

export interface BroochError {
  status: number;
  code: string | null;
  message: string;
  messageKey: string | null;
  correlationId: string | null;
  traceId: string | null;
  redirectUrl: string | null;
  fieldErrors: Record<string, FieldValidationError[]> | null;
  requiredPermissions: string[] | null;
  retryAfterSeconds: number | null;
  raw: unknown;
}

/**
 * Shapes a failure that never travelled through the HTTP pipeline so it can be published on
 * the one global banner.
 *
 * The direct-to-provider tokenization call deliberately bypasses every interceptor (see
 * `MoyasarTokenizationService`), so its rejections would otherwise have nowhere to surface —
 * and growing a second, page-local error UI for them is exactly what the error-handling rules
 * forbid. `status: 0` marks it as client-side; there is no `traceId` because no Brooch request
 * was made.
 */
export function clientError(code: string, message: string): BroochError {
  return {
    status: 0,
    code,
    message,
    messageKey: null,
    correlationId: null,
    traceId: null,
    redirectUrl: null,
    fieldErrors: null,
    requiredPermissions: null,
    retryAfterSeconds: null,
    raw: null,
  };
}

/**
 * True for a failure that came through the HTTP error interceptor: it has already been shown on
 * the banner (or turned into a navigation), so a form only has to stop. Anything else is a real
 * fault and must keep propagating.
 */
export function isHandledApiError(error: unknown): error is BroochError {
  return (
    !!error &&
    typeof error === 'object' &&
    'status' in error &&
    'code' in error &&
    'message' in error &&
    'raw' in error
  );
}

export function isValidationError(error: BroochError): boolean {
  return error.code === 'Validation' || !!error.fieldErrors;
}

export function isRateLimited(error: BroochError): boolean {
  return (
    error.status === 429 ||
    error.code === 'Request.RateLimitExceeded' ||
    error.code === 'Auth.RateLimited'
  );
}

/**
 * True when a failure says nothing about the request itself — the network dropped, the server
 * hiccuped or asked us to slow down — so asking again later may well succeed.
 *
 * A 4xx refusal is an answer, not an outage: retrying a 404 or a 403 only repeats it. Status `0`
 * is how a request that never reached a server surfaces after normalization.
 */
export function isTransientError(error: BroochError): boolean {
  return error.status === 0 || error.status === 408 || error.status >= 500 || isRateLimited(error);
}

export function isApplicationAccessDenied(error: BroochError): boolean {
  return error.code === 'Auth.ApplicationAccessDenied';
}

export function isLoginIntentFailure(error: BroochError): boolean {
  return !!error.code?.startsWith('Account.LoginIntent.');
}

export function isNavigableRedirect(url: string | null | undefined): url is string {
  if (!url) {
    return false;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * The HTTP status behind a failure, or null. Angular resources wrap an error that is not an
 * `Error` instance (our normalized `BroochError` is a plain object) in their own `Error` with the
 * original in `cause`, so this looks through up to two `cause` links.
 */
export function failureStatus(error: unknown): number | null {
  let current: unknown = error;
  for (let depth = 0; depth < 3 && current !== null && typeof current === 'object'; depth++) {
    const status = (current as { status?: unknown }).status;
    if (typeof status === 'number') {
      return status;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return null;
}

export function isSafeReturnUrl(value: string | null): value is string {
  return value !== null && value.startsWith('/') && !value.startsWith('//');
}
