/**
 * `npm run start:local`: the dev server against the local API (http://127.0.0.1:5050) through `proxy.local.json`,
 * so the session cookie (`.brooch.sa`) is set on this origin exactly as staging sets it. The default `ng serve`
 * keeps talking to staging, which the mocked end-to-end suite relies on.
 */
export const environment = {
  production: false,
  appKey: 'account' as const,
  apiBaseUrl: 'https://stg.api.brooch.sa/api/v1',
  /** Local `ng serve` only. Production file replacement sets this to false. */
  sendDevClientHeader: true,
  /** Marketplace demo (mock data, docs/marketplace). Never on in production. */
  marketplaceDemo: true,
};
