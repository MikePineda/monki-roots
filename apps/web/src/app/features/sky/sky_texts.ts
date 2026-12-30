import { Injectable, inject } from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { numberText } from '../../domain/number_text'
import type { NestedPhrase } from '../../domain/phrase'
import { pluralKey } from '../../domain/plural_key'
import type { Constellation } from '../../domain/sky/constellation'
import type { SkyPerson } from '../../domain/sky/viewer_sky'
import { yearText } from '../../domain/year_text'
import { grandparentWord } from '../../domain/tree/grandparent_word'
import { namePlaceholderKey } from '../../domain/tree/name_placeholder'
import { isSaidToLive } from '../../domain/tree/said_to_live'
import { TreeStore } from '../../core/tree/tree.store'

/** What this page says of stars and constellations, in the language of the app. */
@Injectable()
export class SkyTexts {
  readonly phrases = inject(PhraseTexts)
  private readonly store = inject(TreeStore)

  key(key: string, params: NestedPhrase['params'] = {}): string {
    return this.phrases.key(key, params)
  }

  /** "12 personas": a key with `.one` and `.other`. */
  counted(key: string, count: number): string {
    return this.key(pluralKey(key, count, this.phrases.language()), { count: this.number(count) })
  }

  number(value: number): string {
    return numberText(value, this.phrases.language())
  }

  /** Never empty: the server can hide who is living, and somebody may have no name. */
  person(person: { id: string; name: string; living: boolean }): string {
    return person.name.trim() || this.key(namePlaceholderKey(person))
  }

  /** "bisabuelo" and "por tu abuelo paterno": together no two constellations are alike. */
  private head({
    kinship,
    branch,
    grandparentGender,
  }: Constellation): [kinship: string, through: string] {
    const word = grandparentWord(branch, grandparentGender)
    return [kinship[this.phrases.language()], this.key(`sky.through.${word}`)]
  }

  /** The name in one line: the surname, and who its head is when it takes that to tell it apart. */
  constellation(constellation: Constellation): string {
    const { surname, isShared } = constellation
    const head = this.head(constellation).join(' ')
    if (surname === null) return this.key('sky.unnamed', { head })
    return isShared ? this.key('sky.shared', { surname, head }) : surname
  }

  /** The same for the chart, where a long line finds no room. */
  constellationLines(constellation: Constellation): string[] {
    const { surname, isShared } = constellation
    const head = this.head(constellation)
    if (surname === null) return head
    return isShared ? [surname, ...head] : [surname]
  }

  /** "Tu bisabuelo por tu abuelo paterno": where the constellation starts. */
  startsAt(constellation: Constellation): string {
    return this.key('sky.startsAt', { head: this.head(constellation).join(' ') })
  }

  /** "120 personas · hasta la generación 31 · desde 1612 · 4 de leyenda". */
  constellationDetail(constellation: Constellation): string {
    const { stars, deepest, oldest, legendary, severalPaths } = constellation
    const language = this.phrases.language()
    return [
      this.counted('sky.persons', stars),
      this.key('sky.reaches', { generation: this.number(deepest) }),
      oldest === null
        ? this.key('sky.noYear')
        : this.key('sky.oldest', { year: yearText(oldest, language) }),
      ...(legendary > 0 ? [this.key('sky.ofLegend', { count: this.number(legendary) })] : []),
      ...(severalPaths > 0
        ? [this.key('sky.bySeveral', { count: this.number(severalPaths) })]
        : []),
    ].join(' · ')
  }

  /** "Gen. 3 · tu bisabuelo · 1812"; of somebody living, that they are and no year. */
  personDetail(person: SkyPerson): string {
    const { id, generation, kinship, year, living, legendary, severalPaths } = person
    const language = this.phrases.language()
    return [
      generation === 0
        ? this.key('thread.you')
        : this.key('thread.step', {
            generation: this.number(generation),
            kinship: kinship[language],
          }),
      isSaidToLive({ id, living })
        ? this.key('lineEnds.alive')
        : year === null
          ? this.key('thread.undated')
          : year.event === 'death'
            ? this.key('thread.died', { year: yearText(year, language) })
            : yearText(year, language),
      ...(legendary ? [this.key('person.legendary')] : []),
      ...(severalPaths ? [this.key('sky.severalPaths')] : []),
    ].join(' · ')
  }
}
