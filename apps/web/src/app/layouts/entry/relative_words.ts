import { inject } from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import type { NameCandidate, ParentSuggestion, PersonSheet } from '../../core/tree/tree_view_models'
import { listed } from '../../domain/listed'
import type { PersonRef } from '../../domain/tree/person_ref'
import { personFaces } from '../people/person_faces'

type Named = Pick<PersonRef, 'id' | 'name' | 'living'>

/**
 * What tells a person among the suggestions, in the words of the family: their parents,
 * whoever is beside them, their children. Never a year, which nobody alive is told by. It
 * needs the `PhraseTexts` of whoever asks.
 */
export function relativeWords() {
  const texts = inject(PhraseTexts)
  const faces = personFaces()

  const names = (people: readonly (Named | null)[]) =>
    listed(
      people.filter((person) => person !== null).map((person) => faces.nameOf(person)),
      texts.language()
    )
  const line = (key: 'parents' | 'beside' | 'children', people: readonly (Named | null)[]) =>
    people.some((person) => person !== null)
      ? [texts.key(`entry.name.${key}`, { names: names(people) })]
      : []
  const joined = (lines: string[]) => (lines.length === 0 ? null : lines.join(' · '))
  return {
    names,
    /** Under "Is this you?": what no namesake has, or all there is when nothing tells them apart. */
    ofCandidate({ father, mother, partners, namesakes, toldApartBy }: NameCandidate) {
      const parents = line('parents', [father, mother])
      const beside = line('beside', partners)
      if (toldApartBy === 'partner') return joined(beside)
      const needsBoth = toldApartBy === null && (namesakes > 0 || parents.length === 0)
      return joined(needsBoth ? [...parents, ...beside] : parents)
    },
    /** Of somebody alive, their parents: whoever chose a namesake sees it here. */
    ofPerson: (person: Pick<PersonSheet, 'living' | 'parents'> | undefined) =>
      person?.living ? joined(line('parents', person.parents)) : null,
    ofParents: ({ beside, children }: ParentSuggestion) =>
      joined([...line('beside', beside), ...line('children', children)]),
  }
}
