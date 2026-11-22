import { failureStatus } from './error.model';

describe('failureStatus', () => {
  it('reads the status of a normalized API error', () => {
    expect(failureStatus({ status: 403, code: 'Auth.Forbidden', message: 'x' })).toBe(403);
  });

  it('looks through the wrapper Angular resources put around non-Error failures', () => {
    const wrapped = new Error('Resource returned an error', {
      cause: { status: 500, code: null, message: 'x' },
    });
    expect(failureStatus(wrapped)).toBe(500);
  });

  it('treats a request that never reached a server as status 0', () => {
    expect(failureStatus(new Error('wrapped', { cause: { status: 0, message: 'offline' } }))).toBe(
      0,
    );
  });

  it('returns null when no status can be found', () => {
    expect(failureStatus(new Error('plain'))).toBeNull();
    expect(failureStatus(undefined)).toBeNull();
    expect(failureStatus('text')).toBeNull();
  });
});
