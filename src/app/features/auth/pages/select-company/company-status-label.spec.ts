import ar from '../../../../../../public/i18n/ar.json';
import en from '../../../../../../public/i18n/en.json';
import { TenantStatus } from '../../../../enums/domain.enums';

/** Every company status the API can send has a name in both languages (ACC-017, #3131). */
describe('Select company — status badge texts', () => {
  const statuses: TenantStatus[] = ['Onboarding', 'Active', 'Suspended', 'Disabled'];

  it('names every status in English and Arabic', () => {
    for (const status of statuses) {
      expect(en.auth.selectCompany.status[status]).toBeTruthy();
      expect(ar.auth.selectCompany.status[status]).toBeTruthy();
    }
  });

  it('does not show the English word on the Arabic page', () => {
    for (const status of statuses) {
      expect(ar.auth.selectCompany.status[status]).not.toBe(status);
      expect(ar.auth.selectCompany.status[status]).toMatch(/[؀-ۿ]/);
    }
  });
});
