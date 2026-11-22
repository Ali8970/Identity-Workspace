import { AppLanguage } from '../../core/i18n/language.service';

function locale(language: AppLanguage): string {
  return language === 'ar' ? 'ar-SA' : 'en-US';
}

/** A count in the page's digits: "12" in English, "١٢" in Arabic. */
export function formatCount(value: number, language: AppLanguage): string {
  return new Intl.NumberFormat(locale(language), { maximumFractionDigits: 0 }).format(value);
}

/** A server percentage (15 means 15 %) in the page's own percent style. */
export function formatPercent(value: number, language: AppLanguage): string {
  return new Intl.NumberFormat(locale(language), {
    style: 'percent',
    maximumFractionDigits: 2,
  }).format(value / 100);
}
