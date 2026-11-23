import {
  PackageDisabledReason,
  RenewalBlockedReason,
  SubscriptionOperationStatus,
  SubscriptionOrigin,
  SubscriptionPaymentState,
  SubscriptionProvisioningState,
  SubscriptionStatus,
  TokenizedPaymentState,
} from '../enums/domain.enums';

/**
 * Wire DTOs for the tenant-facing Subscription surface (purchase + payment).
 *
 * Every decision the UI makes about money comes from an explicit field on these types —
 * `isFree`, `requiresPayment`, `isAvailable`, `paymentState`, `canRetryPayment`. Nothing is
 * derived from a price or a display string, and the SPA never sends an amount, a currency
 * or a status back.
 */

export interface SubscriptionFeatureView {
  code: string;
  nameAr: string | null;
  nameEn: string | null;
  limit: number | null;
}

/**
 * GET /subscriptions/available-packages — the priced catalogue, evaluated against THIS tenant.
 *
 * `isFree` decides whether a package is free; a zero `price` does not. `isAvailable` +
 * `disabledReason` are the server's per-tenant verdict and are rendered, never recomputed.
 */
export interface AvailablePackageView {
  packageId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  price: number;
  currency: string;
  durationMonths: number;
  isFree: boolean;
  requiresPayment: boolean;
  isTrialAvailable: boolean;
  trialPeriodDays: number | null;
  displayOrder: number;
  includedApplications: string[];
  features: SubscriptionFeatureView[];
  limits: Record<string, number>;
  /**
   * The server's per-tenant verdict on whether this package can be picked right now, and why
   * not. This pair is the ONLY authority on selectability — the SPA never works out for itself
   * that a package is ineligible, because it cannot see what the server is weighing.
   */
  isAvailable: boolean;
  disabledReason: PackageDisabledReason | string | null;
  /** Choosing this package spends the company's one free trial. A free package is not a trial. */
  isFreeTrial: boolean;
  /** `price` already holds the VAT; these are its parts as the server worked them out. */
  priceExcludingVat: number | null;
  vatAmount: number | null;
  vatRatePercent: number | null;
  /** What the package's features cost a month, before the term and the package discount. */
  monthlySubtotal: number | null;
  basePrice: number | null;
  discountAmount: number | null;
  /**
   * The package Brooch suggested to this company; the server sorts it first and lists it only
   * while it can be offered. Information only: it is never pre-selected or bought for the owner.
   */
  isRecommended?: boolean;
  /** A private package this company was given access to (by a suggestion). */
  isPrivate?: boolean;
}

/**
 * The public tokenization settings for one paid purchase.
 *
 * The publishable key can only mint a temporary token — it can never move money — which is
 * what makes it safe in a page. It arrives per purchase, so it is never hardcoded, never put
 * in an environment file and never cached across purchases.
 */
export interface PaymentConfiguration {
  provider: string;
  publishableKey: string;
  tokenizationUrl: string;
}

/** POST /subscriptions — the package id and nothing else. */
export interface StartSubscriptionRequest {
  packageId: string;
}

/**
 * POST /subscriptions — the server's decision point between a free package and a paid one.
 *
 * `requiresPayment: false` means the subscription is already active and provisioned.
 * `requiresPayment: true` means a `PendingPayment` operation exists and `paymentConfiguration`
 * is how the browser tokenizes a card. This flag — not the catalogue's — is authoritative.
 */
export interface SubscriptionChangeResult {
  operationId: string;
  status: SubscriptionOperationStatus;
  requiresPayment: boolean;
  paymentConfiguration: PaymentConfiguration | null;
  redirectUrl: string | null;
  amount: number;
  currency: string;
  targetPackageId: string;
  paymentExpiresAt: string | null;
  subscriptionId: string | null;
  requiresReauthentication: boolean;
}

/** POST /subscription-operations/{id}/pay — a temporary provider token, nothing else. */
export interface PaySubscriptionOperationRequest {
  token: string;
}

/** POST /subscription-operations/{id}/payments/verify — a handle to look up, never proof. */
export interface VerifySubscriptionPaymentRequest {
  providerPaymentId: string;
}

/**
 * The answer to a tokenized charge or to a verification.
 *
 * `paymentState` is what the provider was verified to have done, server-to-server. A callback
 * query string never sets it. `requiresRedirect` + `redirectUrl` is a 3DS authentication step,
 * not a hosted checkout.
 */
export interface SubscriptionPaymentResult {
  operationId: string;
  paymentState: TokenizedPaymentState;
  status: SubscriptionOperationStatus;
  requiresRedirect: boolean;
  redirectUrl: string | null;
  canRetryPayment: boolean;
  subscriptionStatus: SubscriptionStatus | null;
  provisioningStatus: SubscriptionProvisioningState | null;
  subscriptionId: string | null;
  requiresReauthentication: boolean;
  attemptNumber: number;
  cardBrand: string | null;
  cardLastFour: string | null;
  amount: number;
  currency: string;
  completionUrl: string | null;
  failureCode: string | null;
}

/**
 * GET /subscription-operations/{id} — the single source of truth for "where is this purchase".
 * The only response a result screen may treat as proof of payment.
 */
export interface SubscriptionOperationStatusView {
  operationId: string;
  status: SubscriptionOperationStatus;
  requiresPayment: boolean;
  paymentState: SubscriptionPaymentState | null;
  canRetryPayment: boolean;
  subscriptionStatus: SubscriptionStatus | null;
  provisioningStatus: SubscriptionProvisioningState | null;
  redirectUrl: string | null;
  targetPackageId: string;
  amount: number;
  currency: string;
  subscriptionId: string | null;
  failureCode: string | null;
  createdAt: string;
  expiresAt: string | null;
  completedAt: string | null;
}

/**
 * POST /subscription-operations/{id}/retry-payment — the same purchase reopened, plus fresh
 * tokenization settings. Every attempt needs a brand-new token; a consumed one is never reused.
 */
export interface SubscriptionRetryPaymentResult {
  operationId: string;
  status: SubscriptionOperationStatus;
  requiresPayment: boolean;
  paymentConfiguration: PaymentConfiguration | null;
  redirectUrl: string | null;
  amount: number;
  currency: string;
  targetPackageId: string;
  subscriptionId: string | null;
  requiresReauthentication: boolean;
  expiresAt: string | null;
}

/** POST /subscription-operations/{id}/retry-provisioning — resumes setup, never charges again. */
export interface SubscriptionProvisioningRetryResult {
  operationId: string;
  status: SubscriptionOperationStatus;
  subscriptionId: string | null;
  requiresReauthentication: boolean;
  redirectUrl: string | null;
}

/** One feature line of frozen commercial terms: what it costs a month, beyond what is included. */
export interface SubscriptionCommercialTermsLineView {
  featureCode: string;
  featureType: string;
  applicationKey: string;
  nameEn: string;
  nameAr: string;
  quantity: number | null;
  includedQuantity: number;
  chargeableQuantity: number;
  monthlyUnitPrice: number | null;
  monthlyAmount: number | null;
}

/**
 * The price of a term as the server froze it: monthly subtotal × months, less the package
 * discount, VAT included. Displayed only — nothing here is recomputed or sent back.
 */
export interface SubscriptionCommercialTermsView {
  packageId: string;
  nameEn: string;
  nameAr: string;
  isFreeTrial: boolean;
  subscriptionType: string;
  durationMonths: number;
  currency: string;
  lines: SubscriptionCommercialTermsLineView[];
  monthlyApplicationSubtotal: number | null;
  monthlyQuantitySubtotal: number | null;
  monthlySubtotal: number | null;
  basePrice: number;
  discountPercent: number;
  discountAmount: number;
  suggestedPrice: number;
  finalPriceOverride: number | null;
  finalPrice: number;
  vatRatePercent: number;
  priceExcludingVat: number;
  vatAmount: number;
  applications: string[];
  quantityLimits: Record<string, number | null>;
  quotedAt: string;
}

/** The pending operation as GET /subscriptions/current reports it. */
export interface PendingOperationView {
  operationId: string;
  /** `Renewal` when the open purchase renews the current term. */
  origin: SubscriptionOrigin | string;
  commercialTerms: SubscriptionCommercialTermsView | null;
  status: SubscriptionOperationStatus;
  targetPackageId: string;
  amount: number;
  currency: string;
  requiresPayment: boolean;
  isPayable: boolean;
  createdAt: string;
  expiresAt: string | null;
  resultingSubscriptionId: string | null;
  failureCode: string | null;
}

/** The package a term was bought on, as the server snapshotted it at purchase. */
export interface SubscriptionPackageView {
  packageId: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string | null;
  descriptionAr: string | null;
  price: number;
  currency: string;
  /** `null` for the permanent free term. */
  durationMonths: number | null;
  isFree: boolean;
  requiresPayment: boolean;
  priceExcludingVat: number | null;
  vatAmount: number | null;
  vatRatePercent: number | null;
  isFreeTrial: boolean;
}

/** The live term. `effectiveStatus` is already worked out against the current time. */
export interface SubscriptionView {
  subscriptionId: string;
  type: string;
  status: SubscriptionStatus | string;
  effectiveStatus: SubscriptionStatus | string;
  allowsAccess: boolean;
  origin: SubscriptionOrigin | string;
  startsAt: string;
  endsAt: string;
  trialEndsAt: string | null;
  graceEndsAt: string | null;
  activatedAt: string | null;
  package: SubscriptionPackageView;
  includedApplications: string[];
  features: SubscriptionFeatureView[];
  limits: Record<string, number>;
  commercialTerms: SubscriptionCommercialTermsView | null;
}

/** GET /subscriptions/current — the live term and any purchase still open. */
export interface CurrentSubscriptionView {
  subscription: SubscriptionView | null;
  hasActiveSubscription: boolean;
  pendingOperation: PendingOperationView | null;
  pendingPayment: unknown | null;
}

/**
 * True while the backend is still working on the purchase — the provider has not settled, or
 * provisioning is running. This is the poll condition; it is read off the response, never
 * guessed from elapsed time.
 */
export function isOperationSettling(view: SubscriptionOperationStatusView): boolean {
  return (
    view.provisioningStatus === 'Running' ||
    view.paymentState === 'Processing' ||
    view.paymentState === 'Pending'
  );
}

/** One side of a renewal comparison: the term now, or the term a renewal would buy. */
export interface SubscriptionRenewalTermsView {
  packageId: string;
  nameEn: string;
  nameAr: string;
  durationMonths: number | null;
  price: number;
  currency: string;
  applications: string[];
  limits: Record<string, number | null>;
}

/** A limit that a renewal adds, removes or changes. */
export interface SubscriptionRenewalLimitChangeView {
  featureCode: string;
  nameEn: string | null;
  nameAr: string | null;
  currentLimit: number | null;
  renewalLimit: number | null;
  isAdded: boolean;
  isRemoved: boolean;
}

/**
 * GET /subscriptions/renewal-preview — whether the current term can be renewed now, and what a
 * renewal on today's package terms would change. `canRenew` and `blockedReason` decide the
 * screen; the comparison fields are the server's, never worked out here.
 */
export interface SubscriptionRenewalPreviewView {
  subscriptionId: string;
  canRenew: boolean;
  blockedReason: RenewalBlockedReason | string | null;
  renewalOpensAt: string | null;
  current: SubscriptionRenewalTermsView;
  renewal: SubscriptionRenewalTermsView | null;
  renewalCommercialTerms: SubscriptionCommercialTermsView | null;
  addedApplications: string[];
  removedApplications: string[];
  limitChanges: SubscriptionRenewalLimitChangeView[];
  excludedFeatures: SubscriptionFeatureView[];
  priceChanged: boolean;
  durationChanged: boolean;
}
