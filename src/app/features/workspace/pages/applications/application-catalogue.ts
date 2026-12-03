import { AvailableApplicationDto } from '../../../../models/auth.model';

/** Product codes shown on the applications launcher — Figma grid order (LTR). */
export const PRODUCT_CODES = ['los', 'aos', 'mos', 'sos', 'dos', 'ios'] as const;

export type ProductCode = (typeof PRODUCT_CODES)[number];

/** Permanent catalogue products plus Administration when `/me` returns it. */
export type LauncherCode = ProductCode | 'administration';

export interface LauncherApplication {
  code: LauncherCode;
  /** CSS color, usually `var(--app-mos)` and friends. */
  accent: string;
  /** Light-theme mark (navy Brooch wordmark). */
  mark: string;
  /** Dark-theme mark (white Brooch wordmark, accent kept). */
  markDark: string;
  /** The mark is the full Brooch logo with its tagline, drawn taller than a wordmark. */
  markWithTagline: boolean;
  /** Product line under the card (`RE LOS`…); `null` draws none. */
  line: string | null;
  lineDark: string | null;
  /** Present in the backend `availableApplications` payload. */
  active: boolean;
  /** Active and the backend URL is an absolute http(s) address. */
  launchable: boolean;
  url: string | null;
  isCurrent: boolean;
}

interface CatalogueEntry {
  code: ProductCode;
  accent: string;
  mark: string;
  markDark: string;
  markWithTagline: boolean;
  line: string;
  lineDark: string;
}

const CATALOGUE: readonly CatalogueEntry[] = [
  entry('los', 'var(--app-los)'),
  entry('aos', 'var(--app-aos)'),
  entry('mos', 'var(--app-mos)'),
  entry('sos', 'var(--app-sos)'),
  entry('dos', 'var(--app-dos)'),
  entry('ios', 'var(--app-ios)'),
];

/** Platform Administration — shown only when `/me` includes the registry key. */
const ADMINISTRATION_CARD = {
  code: 'administration' as const,
  accent: 'var(--app-hr)',
  // Identity's Brooch logo with its tagline (العقار صار أسهل): all blue in light, all white in
  // dark. No product line: Administration is not an RE product.
  mark: '/images/apps/administration-mark.svg',
  markDark: '/images/apps/administration-mark-dark.svg',
  markWithTagline: true,
  line: null,
  lineDark: null,
};

function entry(code: ProductCode, accent: string): CatalogueEntry {
  return {
    code,
    accent,
    mark: `/images/apps/${code}-mark.svg`,
    markDark: `/images/apps/${code}-mark-dark.svg`,
    markWithTagline: false,
    line: `/images/apps/${code}-line.svg`,
    lineDark: `/images/apps/${code}-line-dark.svg`,
  };
}

/**
 * Registry keys from `availableApplications` that are one of the six products, compared
 * after `compact` (so `developer_portal` is looked up as `developerportal`).
 * Account is the hub the user is already in, so it does not light up a card.
 * Administration is handled separately and only appears when the API returns it.
 * CRM is RE SOS (sales), the Developer Portal is RE DOS, landlord is RE MOS and
 * listing is RE LOS.
 */
const KEY_ALIASES: Readonly<Record<string, ProductCode>> = {
  listing: 'los',
  listings: 'los',
  landlord: 'mos',
  crm: 'sos',
  developerportal: 'dos',
};

/**
 * Maps a backend application onto a catalogue product.
 * Accepts the registry keys (`listing`, `landlord`, `crm`, `developer_portal`) and the
 * product codes (`mos`, `re-mos`, `RE MOS`), including the code inside a display name.
 * Account and administration are not catalogue products (administration is injected
 * separately when present).
 */
export function productCodeFromApplication(
  app: Pick<AvailableApplicationDto, 'key' | 'nameEn' | 'nameAr'>,
): ProductCode | null {
  const key = compact(app.key);
  if (key === 'account' || key === 'administration') {
    return null;
  }
  const alias = KEY_ALIASES[key];
  if (alias) {
    return alias;
  }
  for (const value of [app.key, app.nameEn, app.nameAr]) {
    const code = matchProductCode(value);
    if (code) {
      return code;
    }
  }
  return null;
}

function compact(value: string | null | undefined): string {
  return (value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function matchProductCode(value: string | null | undefined): ProductCode | null {
  if (!value) {
    return null;
  }
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const token = compact(value);
  for (const code of PRODUCT_CODES) {
    if (token === code || token === `re${code}` || normalized.split(' ').includes(code)) {
      return code;
    }
  }
  return null;
}

function administrationFromPayload(
  returned: readonly AvailableApplicationDto[],
  canLaunch: (url: string | null | undefined) => boolean,
): LauncherApplication | null {
  const match = returned.find((app) => compact(app.key) === 'administration');
  if (!match) {
    return null;
  }
  const url = match.url ?? null;
  return {
    ...ADMINISTRATION_CARD,
    active: true,
    launchable: canLaunch(url),
    url: canLaunch(url) ? url : null,
    isCurrent: match.isCurrent ?? false,
  };
}

/**
 * Every catalogue product, with `active` set for the ones the backend returned.
 * Products the payload does not mention stay inactive.
 * Administration is appended only when `/me.availableApplications` includes it —
 * it never appears as an unavailable catalogue slot.
 * Available apps are listed first (catalogue order within each group) so the
 * first grid row is filled with openable cards.
 */
export function buildLauncherApps(
  returned: readonly AvailableApplicationDto[],
  canLaunch: (url: string | null | undefined) => boolean,
): LauncherApplication[] {
  const byCode = new Map<ProductCode, AvailableApplicationDto>();
  for (const app of returned) {
    const code = productCodeFromApplication(app);
    if (code && !byCode.has(code)) {
      byCode.set(code, app);
    }
  }

  const apps: LauncherApplication[] = CATALOGUE.map((item) => {
    const match = byCode.get(item.code);
    const url = match?.url ?? null;
    return {
      ...item,
      active: match !== undefined,
      launchable: match !== undefined && canLaunch(url),
      url: canLaunch(url) ? url : null,
      isCurrent: match?.isCurrent ?? false,
    };
  });

  const ordered = [...apps.filter((item) => item.active), ...apps.filter((item) => !item.active)];
  const administration = administrationFromPayload(returned, canLaunch);
  return administration ? [administration, ...ordered] : ordered;
}
