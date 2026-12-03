import { describe, expect, it } from 'vitest';
import { AvailableApplicationDto } from '../../../../models/auth.model';
import { buildLauncherApps, productCodeFromApplication } from './application-catalogue';

function app(
  partial: Partial<AvailableApplicationDto> & Pick<AvailableApplicationDto, 'key'>,
): AvailableApplicationDto {
  return {
    nameAr: '',
    nameEn: '',
    url: 'https://apps.brooch.example',
    isCurrent: false,
    ...partial,
  };
}

describe('productCodeFromApplication', () => {
  it('matches a bare product key', () => {
    expect(productCodeFromApplication(app({ key: 'mos' }))).toBe('mos');
  });

  it('matches a prefixed or spaced product code', () => {
    expect(productCodeFromApplication(app({ key: 'RE-LOS' }))).toBe('los');
    expect(productCodeFromApplication(app({ key: 'other', nameEn: 'RE AOS' }))).toBe('aos');
  });

  it('maps the registry keys the backend returns', () => {
    expect(productCodeFromApplication(app({ key: 'listing', nameEn: 'Listing' }))).toBe('los');
    expect(productCodeFromApplication(app({ key: 'landlord', nameEn: 'Landlord' }))).toBe('mos');
    expect(productCodeFromApplication(app({ key: 'crm', nameEn: 'CRM' }))).toBe('sos');
  });

  it('maps the developer portal registry key to RE DOS', () => {
    expect(
      productCodeFromApplication(app({ key: 'developer_portal', nameEn: 'Developer Portal' })),
    ).toBe('dos');
  });

  it('ignores the account hub', () => {
    expect(productCodeFromApplication(app({ key: 'account', nameEn: 'Account' }))).toBeNull();
  });

  it('ignores administration — it is injected only when the API returns it', () => {
    expect(
      productCodeFromApplication(app({ key: 'administration', nameEn: 'Administration' })),
    ).toBeNull();
  });
});

describe('buildLauncherApps', () => {
  const canLaunch = (url: string | null | undefined) => !!url?.startsWith('https://');

  it('keeps every product and activates only the ones the backend returned', () => {
    const apps = buildLauncherApps(
      [
        app({ key: 'account', url: 'https://account.brooch.example', isCurrent: true }),
        app({ key: 'crm', url: 'https://crm.brooch.example' }),
        app({ key: 'listing', url: 'https://listing.brooch.example' }),
        app({ key: 'landlord', url: 'https://landlord.brooch.example' }),
      ],
      canLaunch,
    );

    expect(apps.map((item) => item.code)).toEqual(['los', 'mos', 'sos', 'aos', 'dos', 'ios']);
    expect(apps.filter((item) => item.active).map((item) => item.code)).toEqual([
      'los',
      'mos',
      'sos',
    ]);
    expect(apps.find((item) => item.code === 'mos')).toMatchObject({
      launchable: true,
      url: 'https://landlord.brooch.example',
    });
    expect(apps.find((item) => item.code === 'los')?.url).toBe('https://listing.brooch.example');
    expect(apps.find((item) => item.code === 'sos')?.url).toBe('https://crm.brooch.example');
    expect(apps.find((item) => item.code === 'aos')?.active).toBe(false);
  });

  it('keeps a returned app inactive to launch when its url is not navigable', () => {
    const [mos] = buildLauncherApps([app({ key: 'mos', url: '' })], canLaunch);
    expect(mos.active).toBe(true);
    expect(mos.launchable).toBe(false);
    expect(mos.url).toBeNull();
  });

  it('activates RE SOS from CRM and leaves RE DOS off', () => {
    const apps = buildLauncherApps(
      [
        app({ key: 'account', url: 'https://account.brooch.example', isCurrent: true }),
        app({ key: 'crm', url: 'https://crm.brooch.example' }),
      ],
      canLaunch,
    );

    expect(apps.filter((item) => item.active).map((item) => item.code)).toEqual(['sos']);
    expect(apps.find((item) => item.code === 'dos')?.active).toBe(false);
  });

  it('activates RE DOS from the developer portal and keeps its url', () => {
    const apps = buildLauncherApps(
      [
        app({ key: 'account', url: 'https://account.brooch.example', isCurrent: true }),
        app({ key: 'developer_portal', url: 'https://developer-portal.brooch.example' }),
      ],
      canLaunch,
    );

    expect(apps.filter((item) => item.active).map((item) => item.code)).toEqual(['dos']);
    expect(apps.find((item) => item.code === 'dos')).toMatchObject({
      launchable: true,
      url: 'https://developer-portal.brooch.example',
    });
    expect(apps.find((item) => item.code === 'sos')?.active).toBe(false);
  });

  it('shows both RE SOS and RE DOS when the company has CRM and the developer portal', () => {
    const apps = buildLauncherApps(
      [
        app({ key: 'account', url: 'https://account.brooch.example', isCurrent: true }),
        app({ key: 'crm', url: 'https://crm.brooch.example' }),
        app({ key: 'developer_portal', url: 'https://developer-portal.brooch.example' }),
      ],
      canLaunch,
    );

    expect(apps.filter((item) => item.active).map((item) => item.code)).toEqual(['sos', 'dos']);
    expect(apps.find((item) => item.code === 'sos')?.url).toBe('https://crm.brooch.example');
    expect(apps.find((item) => item.code === 'dos')?.url).toBe(
      'https://developer-portal.brooch.example',
    );
  });

  it('prepends Administration only when the API returns it', () => {
    const withoutAdmin = buildLauncherApps(
      [
        app({ key: 'account', url: 'https://account.brooch.example', isCurrent: true }),
        app({ key: 'crm', url: 'https://crm.brooch.example' }),
      ],
      canLaunch,
    );
    expect(withoutAdmin.some((item) => item.code === 'administration')).toBe(false);

    const withAdmin = buildLauncherApps(
      [
        app({ key: 'account', url: 'https://account.brooch.example', isCurrent: true }),
        app({ key: 'crm', url: 'https://crm.brooch.example' }),
        app({
          key: 'administration',
          nameEn: 'Administration',
          nameAr: 'الإدارة',
          url: 'https://administration.brooch.example',
        }),
        app({ key: 'listing', url: 'https://listing.brooch.example' }),
      ],
      canLaunch,
    );

    expect(withAdmin[0]).toMatchObject({
      code: 'administration',
      active: true,
      launchable: true,
      url: 'https://administration.brooch.example',
      mark: '/images/apps/administration-mark.svg',
      markDark: '/images/apps/administration-mark-dark.svg',
      markWithTagline: true,
      line: null,
      lineDark: null,
    });
    expect(withAdmin.filter((item) => item.active).map((item) => item.code)).toEqual([
      'administration',
      'los',
      'sos',
    ]);
  });
});
