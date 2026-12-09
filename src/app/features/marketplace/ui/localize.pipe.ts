import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from '../../../core/i18n/language.service';
import { LocalizedText } from '../models/marketplace.model';

/**
 * Picks the current language's side of a listing text. Impure on purpose: the language is a
 * signal, and a pure pipe would keep the old language's text after a switch.
 */
@Pipe({ name: 'localize', pure: false })
export class LocalizePipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(text: LocalizedText | null | undefined): string {
    return text ? this.language.pick(text.ar, text.en) : '';
  }
}
