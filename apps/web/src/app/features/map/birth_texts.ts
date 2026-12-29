import { Injectable, inject } from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import type { BirthView } from '../../core/tree/tree_view_models'
import { personPath } from '../../domain/address/person_path'
import { shortNames } from '../../domain/fan/short_name'
import { numberText } from '../../domain/number_text'
import { lifespanPhrase } from '../../domain/thread/lifespan_phrase'
import { namePlaceholderKey } from '../../domain/tree/name_placeholder'
import { writtenPlacePhrase } from '../../domain/tree/written_place'
import { rowFace } from '../../layouts/people/row_face'

/** What the map says of somebody who was born in a country. */
@Injectable()
export class BirthTexts {
  private readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)
  private readonly faceOf = rowFace()

  /** Their face and first name, for the sheet over the map. */
  face(row: BirthView) {
    const [whole, first] = shortNames({ name: row.name, givenName: '' })
    return { id: row.id, name: first ?? whole ?? this.name(row), face: this.faceOf(row) }
  }

  /** When, where in the country, and who they are to the viewer. */
  row(row: BirthView) {
    const { texts } = this
    const language = texts.language()
    const { id, year, approximate, legendary } = row
    const written = writtenPlacePhrase(row.place, language)
    return {
      id,
      name: this.name(row),
      face: this.faceOf(row),
      detail: [
        texts.say(lifespanPhrase({ birth: year, death: null, year: null }, language)),
        ...(written === null ? [] : [texts.say(written)]),
        ...(approximate ? [texts.key('map.about')] : []),
        texts.key('thread.step', {
          generation: numberText(row.generation, language),
          kinship: row.kinship[language],
        }),
        ...(legendary ? [texts.key('person.legendary')] : []),
      ].join(' · '),
      legendary,
      link: personPath(this.store.slug() ?? '', id),
    }
  }

  private name({ id, name, living }: BirthView): string {
    return name.trim() || this.texts.key(namePlaceholderKey({ id, living }))
  }
}
