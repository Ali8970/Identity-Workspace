import { TranslateService } from '@ngx-translate/core';
import { formatDays, formatMonths } from './format-months';

/** Echoes the key and the count, so the chosen plural form is visible. */
const translate = {
  instant: (key: string, params: { count: string }) => `${key}|${params.count}`,
} as unknown as TranslateService;

describe('formatMonths and formatDays', () => {
  it('uses the English singular and plural', () => {
    expect(formatMonths(translate, 1, 'en')).toBe('common.months.one|1');
    expect(formatMonths(translate, 12, 'en')).toBe('common.months.other|12');
    expect(formatDays(translate, 1, 'en')).toBe('common.days.one|1');
  });

  it('uses every Arabic plural form, with Arabic digits', () => {
    expect(formatMonths(translate, 1, 'ar')).toBe('common.months.one|١');
    expect(formatMonths(translate, 2, 'ar')).toBe('common.months.two|٢');
    expect(formatMonths(translate, 3, 'ar')).toBe('common.months.few|٣');
    expect(formatMonths(translate, 11, 'ar')).toBe('common.months.many|١١');
    expect(formatMonths(translate, 100, 'ar')).toBe('common.months.other|١٠٠');
    expect(formatDays(translate, 0, 'ar')).toBe('common.days.zero|٠');
  });
});
