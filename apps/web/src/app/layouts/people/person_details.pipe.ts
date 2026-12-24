import { Pipe, inject, type PipeTransform } from '@angular/core'
import { TranslocoService } from '@jsverse/transloco'
import { LanguageService } from '../../core/i18n/language.service'
import type { PersonLine } from '../../domain/tree/person_line'
import { writtenPlacePhrase } from '../../domain/tree/written_place'

/** The second line of a person: "1688–1751 · Villa Serena · tu 9.º abuelo". */
@Pipe({ name: 'personDetails', pure: false })
export class PersonDetailsPipe implements PipeTransform {
  private readonly transloco = inject(TranslocoService)
  private readonly language = inject(LanguageService).language

  transform({ details, birthPlace }: PersonLine, withPlace = false): string {
    const place = withPlace ? writtenPlacePhrase(birthPlace, this.language()) : null
    return [...details, ...(place === null ? [] : [place])]
      .map((text) =>
        typeof text === 'string' ? text : this.transloco.translate(text.key, text.params)
      )
      .join(' · ')
  }
}
