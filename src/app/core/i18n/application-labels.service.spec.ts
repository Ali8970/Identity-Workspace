import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SessionStore } from '../auth/session.store';
import { ApplicationLabels } from './application-labels.service';
import { LanguageService } from './language.service';

const ARABIC: Record<string, string> = {
  'permissions.apps.landlord': 'الملاك',
  'permissions.apps.administration': 'الإدارة',
};

function labels(available: { key: string; nameAr: string; nameEn: string }[]): ApplicationLabels {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: SessionStore,
        useValue: { current: signal({ availableApplications: available }) },
      },
      {
        provide: LanguageService,
        useValue: {
          pick: (ar: string) => ar,
          labelOr: (key: string, fallback: string) => ARABIC[key] ?? fallback,
        },
      },
    ],
  });
  return TestBed.inject(ApplicationLabels);
}

describe('ApplicationLabels', () => {
  it('uses the session name of an application the user holds a role in', () => {
    expect(labels([{ key: 'crm', nameAr: 'إدارة العملاء', nameEn: 'CRM' }]).label('crm')).toBe(
      'إدارة العملاء',
    );
  });

  it('names an application outside the session from the app catalogue, never as its raw key', () => {
    const service = labels([]);
    expect(service.label('landlord')).toBe('الملاك');
    expect(service.label('administration')).toBe('الإدارة');
    expect(service.label('listing')).toBe('Listing');
  });
});
