import { HttpErrorResponse } from '@angular/common/http';
import { isHandledApiError } from './error.model';
import { normalizeError } from './normalize-error';

describe('isHandledApiError (ACC-003, #3107)', () => {
  it('recognises a failure the error interceptor has already shown', () => {
    const shown = normalizeError(
      new HttpErrorResponse({ status: 401, error: { code: 'Identity.InvalidCredentials' } }),
    );
    expect(isHandledApiError(shown)).toBe(true);
  });

  it('lets a real fault through', () => {
    expect(isHandledApiError(new TypeError('x is undefined'))).toBe(false);
    expect(isHandledApiError(null)).toBe(false);
    expect(isHandledApiError('boom')).toBe(false);
  });
});
