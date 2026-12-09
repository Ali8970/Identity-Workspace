export const environment = {
  production: false,
  appKey: 'account' as const,
  apiBaseUrl: 'https://stg.api.brooch.sa/api/v1',
  /** Local `ng serve` only. Production file replacement sets this to false. */
  sendDevClientHeader: true,
  /** Marketplace demo (mock data, docs/marketplace). Never on in production. */
  marketplaceDemo: true,
};
