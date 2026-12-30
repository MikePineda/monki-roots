import { computed, inject, type Signal } from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { countryName } from '../../domain/fan/country_name'
import { uniqueGrandparent } from '../../domain/fan/unique_grandparent'
import { shortenedWay } from '../../domain/tree/shortened_way'
import { birthMoment } from '../../domain/tree/birth_moment'
import { deviceOnlyKind } from '../../domain/tree/device_only_person'
import { kinshipSentence } from '../../domain/tree/kinship_phrase'
import type { PersonBrief } from '../../domain/tree/person_brief'
import { personYears } from '../../domain/tree/person_line'
import { writtenPlacePhrase } from '../../domain/tree/written_place'
import type { BranchSlot } from '../../shared/ui/branch/branch'
import type { PanelPerson, PanelRelative } from '../../shared/ui/person-panel/panel-person'
import { personFaces } from './person_faces'

/** Whoever was chosen in a drawing, for its `rt-person-panel` and its `rt-person-peek`. */
export interface ChosenPerson extends PanelPerson {
  id: string
  /** What the tab of the panel says. */
  givenName: string
  /** Years and country, in one line. */
  detail: string
}

/**
 * What the tree says of whoever was chosen in a drawing, the same in all of them. `null` with
 * nobody chosen, and until the first answer; the one before stays until the next one is
 * there, so that nothing blinks. It needs the `PhraseTexts` of the page.
 */
export function chosenPerson(personId: () => string | null): Signal<ChosenPerson | null> {
  const store = inject(TreeStore)
  const texts = inject(PhraseTexts)
  const sheet = lastValue(store.person(() => personId() ?? undefined))

  const { nameOf, shortNameOf, faceOf, branchRef: branchOf } = personFaces()
  const yearsOf = (person: Parameters<typeof personYears>[0]) =>
    personYears(person, texts.language()).map((phrase) => texts.say(phrase))
  const relative = (person: PersonBrief, branch?: BranchSlot): PanelRelative => ({
    id: person.id,
    name: nameOf(person),
    face: faceOf(person, branch),
    detail: yearsOf(person).join(' · '),
    legendary: person.reliability === 'legendary',
    isFixed: deviceOnlyKind(person.id) === 'between',
  })
  return computed(() => {
    const [id, person] = [personId(), sheet()]
    if (id === null || person === undefined) return null
    const language = texts.language()
    const legendary = person.reliability === 'legendary'
    // With one grandparent below them, every path climbs through that one.
    const isOfOne = uniqueGrandparent(person.kinship.value) !== null
    const grandparent = isOfOne ? (person.pathGrandparents.at(0) ?? null) : null
    const branch = branchOf(grandparent)
    const years = [
      ...yearsOf({
        ...person,
        birth: person.birth?.dated ?? null,
        death: person.death?.dated ?? null,
      }),
      ...(legendary ? [texts.key('person.legendary')] : []),
    ]
    const { country } = birthMoment(person)
    const place = person.living
      ? null
      : writtenPlacePhrase(person.birth?.writtenPlace ?? null, language)
    const way = person.examplePaths.at(0) ?? []
    const group = (key: string, people: PersonBrief[], slot?: BranchSlot) => ({
      ...{ id: key, label: texts.key(`person.${key}`) },
      people: people.map((one) => relative(one, slot)),
    })
    return {
      id: person.id,
      name: nameOf(person),
      givenName: person.givenName.trim().split(/\s+/)[0] || nameOf(person),
      face: faceOf(person, branch?.slot),
      legendary,
      lines: [...years, ...(place === null ? [] : [texts.say(place)])],
      detail: [...years, ...(country ? [countryName(country.code, language)] : [])].join(' · '),
      relation: texts.say(kinshipSentence(person.kinship, { grandparent, legendary }, language)),
      ...(branch && { branch }),
      ...(way.length > 2 && {
        way: {
          label: texts.key('person.way'),
          steps: shortenedWay([texts.key('person.you'), ...way.slice(1).map(shortNameOf)]),
        },
      }),
      groups: [
        // Whoever is above somebody of one branch is of the same one.
        group('parents', person.parents, branch?.slot),
        group('coParents', person.coParents),
        group('children', person.children),
      ].filter(({ people }) => people.length > 0),
    }
  })
}
