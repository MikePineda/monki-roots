import { Injectable, computed, inject } from '@angular/core'
import type { GrandparentBranch } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import type { NestedPhrase } from '../../domain/phrase'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import type { SurnamePerson } from '../../domain/surnames/surname_person'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import { grandparentWord } from '../../domain/tree/grandparent_word'
import type { PersonRef } from '../../domain/tree/person_ref'
import { yearText } from '../../domain/year_text'
import type { BranchRef } from '../../shared/ui/branch/branch'
import { namePlaceholderKey } from '../../domain/tree/name_placeholder'
import { isSaidToLive } from '../../domain/tree/said_to_live'

/** What this page says of persons, grandparents and numbers, in the language of the app. */
@Injectable()
export class SurnameTexts {
  readonly phrases = inject(PhraseTexts)
  private readonly store = inject(TreeStore)
  private readonly reach = lastValue(this.store.grandparentReach())
  private readonly known = computed(() => new Map(this.reach()?.map((one) => [one.branch, one])))

  key(key: string, params: NestedPhrase['params'] = {}): string {
    return this.phrases.key(key, params)
  }

  /** "12 antepasados": a key with `.one` and `.other`. */
  counted(key: string, count: number, params: Record<string, string> = {}): string {
    return this.key(pluralKey(key, count, this.phrases.language()), {
      count: this.number(count),
      ...params,
    })
  }

  number(value: number): string {
    return numberText(value, this.phrases.language())
  }

  /** Never empty: the server can hide who is living, and somebody may have no name. */
  person(person: Pick<PersonRef, 'id' | 'name' | 'living'>): string {
    return person.name.trim() || this.key(namePlaceholderKey(person))
  }

  /** By their relation when nobody recorded who they are, or the server hides it. */
  grandparent(branch: GrandparentBranch): string {
    return this.known().get(branch)?.givenName || this.relation('cover.grandparent', branch)
  }

  /** One of the four texts of a group, with the word that fits the grandparent. */
  relation(group: string, branch: GrandparentBranch): string {
    const gender = this.known().get(branch)?.gender ?? 'unknown'
    return this.key(`${group}.${grandparentWord(branch, gender)}`)
  }

  branch(branch: GrandparentBranch | null): BranchRef | undefined {
    return branch === null
      ? undefined
      : { slot: GRANDPARENT_SLOTS[branch], name: this.grandparent(branch) }
  }

  /**
   * "tu bisabuelo · 1812", and under it "generación 3"; of somebody living, that they are and
   * no year.
   */
  details(person: SurnamePerson, ...remarks: string[]): { detail: string; note?: string } {
    const { id, generation, kinship, year, living, legendary } = person
    const language = this.phrases.language()
    const when = isSaidToLive({ id, living })
      ? this.key('lineEnds.alive')
      : year === null
        ? this.key('thread.undated')
        : year.event === 'death'
          ? this.key('thread.died', { year: yearText(year, language) })
          : yearText(year, language)
    const notes = [
      ...(generation === 0
        ? []
        : [this.key('thread.atGeneration', { generation: this.number(generation) })]),
      ...(legendary ? [this.key('person.legendary')] : []),
      ...remarks,
    ]
    return {
      detail: [
        generation === 0
          ? this.key('thread.you')
          : this.key('timeline.kinship', { kinship: kinship[language] }),
        when,
      ].join(' · '),
      ...(notes.length > 0 && { note: notes.join(' · ') }),
    }
  }
}
