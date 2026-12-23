import { Pipe, inject, type PipeTransform } from '@angular/core'
import { TranslocoService } from '@jsverse/transloco'
import type { PersonLine } from '../../domain/tree/person_line'

/** The second line of a person: "1688–1751 · Villa Serena · tu 9.º abuelo". */
@Pipe({ name: 'personDetails', pure: false })
export class PersonDetailsPipe implements PipeTransform {
  private readonly transloco = inject(TranslocoService)

  transform({ details, birthPlace }: PersonLine, withPlace = false): string {
    const texts = details.map(({ key, params }) => this.transloco.translate(key, params))
    return [...texts, ...(withPlace && birthPlace ? [birthPlace] : [])].join(' · ')
  }
}
