import { TranslateService } from '@ngx-translate/core';
import { AppLanguage } from '../../core/i18n/language.service';
import { formatCount } from './format-number';

/**
 * A count with its noun in the right plural form: `common.<unit>.<form>`, the form chosen by
 * `Intl.PluralRules`. Arabic gets its zero, one, two, few, many and other forms rather than a
 * guessed range.
 */
function formatUnits(
  translate: TranslateService,
  unit: 'months' | 'days',
  count: number,
  language: AppLanguage,
): string {
  const form = new Intl.PluralRules(language === 'ar' ? 'ar' : 'en').select(count);
  return translate.instant(`common.${unit}.${form}`, {
    count: formatCount(count, language),
  }) as string;
}

/** "12 months", "شهران", "١١ شهرًا". */
export function formatMonths(
  translate: TranslateService,
  count: number,
  language: AppLanguage,
): string {
  return formatUnits(translate, 'months', count, language);
}

/** "1 day", "يومان", "١٥ يومًا". */
export function formatDays(translate: TranslateService, count: number, language: AppLanguage): string {
  return formatUnits(translate, 'days', count, language);
}
