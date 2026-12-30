import { Injectable, inject } from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { PortraitStore } from '../../core/portrait/portrait.store'
import { TreeStore } from '../../core/tree/tree.store'
import type { FamilyTree, FamilyTreePerson } from '../../core/tree/tree_view_models'
import { centuryText } from '../../domain/century'
import { birthCenturies } from '../../domain/family_tree/birth_centuries'
import type { FamilyTreePlace } from '../../domain/family_tree/family_tree'
import { numberText } from '../../domain/number_text'
import type { NestedPhrase } from '../../domain/phrase'
import { pluralKey } from '../../domain/plural_key'
import { shortKinship } from '../../domain/tree/kinship_phrase'
import { personYears } from '../../domain/tree/person_line'
import type { TreeDrawing, TreeMark } from '../../shared/ui/family-tree/family-tree-marks'
import { EdgeMark, PersonMark, ReferenceMark } from './family_tree_marks'
import { namePlaceholderKey } from '../../domain/tree/name_placeholder'
import { isSaidToLive } from '../../domain/tree/said_to_live'
import { shareablePersonId } from '../../domain/tree/device_only_person'

/** After the number of a place, for what stands above it. */
const ABOVE = '+'

/** Of a place, in the drawing and in the table. */
/**
 * What tells a partner (`p`) or a child (`c`) of the centre from the others on the page.
 * Whoever exists on this device only goes by their place in the answer: their id is no
 * person's, and no id starts with a space.
 */
export function besideId(kind: 'p' | 'c', persons: readonly { id: string }[], at: number): string {
  return `${kind} ${shareablePersonId(persons[at].id) ?? ` ${at}`}`
}

export function markId({ kind, number }: FamilyTreePlace): string {
  return kind === 'end' || kind === 'more' ? number + ABOVE : number
}

/** What this page says of persons and of gaps, in the language of the app. */
@Injectable()
export class FamilyTreeTexts {
  readonly phrases = inject(PhraseTexts)
  private readonly portraits = inject(PortraitStore)
  /** Whoever looks is not the person the tree is drawn from. */
  readonly speaksOfTheTree = inject(TreeStore).speaksOfTheTree

  key(key: string, params: NestedPhrase['params'] = {}): string {
    return this.phrases.key(key, params)
  }

  /** "262 generaciones más": a key with `.one` and `.other`. */
  counted(key: string, count: number): string {
    const language = this.phrases.language()
    return this.key(pluralKey(key, count, language), { count: numberText(count, language) })
  }

  /** Never empty: the server can hide who is living, and somebody may have no name. */
  name(person: { id: string; name: string; living: boolean }): string {
    return person.name.trim() || this.key(namePlaceholderKey(person))
  }

  years(person: FamilyTreePerson): string | null {
    const [years] = personYears(person, this.phrases.language())
    return years ? this.phrases.say(years) : null
  }

  kinship({ kinship }: FamilyTreePerson): string {
    return this.phrases.say(shortKinship(kinship, this.phrases.language()))
  }

  /** What is under the name. */
  lines(person: FamilyTreePerson): string[] {
    const years = this.years(person)
    return [
      ...(years === null ? [] : [years]),
      ...(isSaidToLive(person) ? [this.key('fan.livingShort')] : []),
      ...(person.reliability === 'legendary' ? [this.key('person.legendary')] : []),
    ]
  }

  /** Whom nobody recorded, or how much is known beyond the edge. Nothing for an `outside`. */
  gap({ slots, persons }: FamilyTree, place: FamilyTreePlace): string {
    if (place.kind === 'outside') return ''
    if (place.kind === 'more') {
      return this.counted('familyTree.more', persons[slots[place.child].person].above)
    }
    return this.key(place.kind === 'end' ? 'familyTree.end' : 'familyTree.unknown')
  }

  /** Under the ring of whoever is missed in the family of the viewer. */
  missing(who: 'one' | 'both'): string {
    return this.key(`familyTree.missing.${who}`)
  }

  gapOf(tree: FamilyTree, place: FamilyTreePlace): string {
    if (place.kind === 'outside') return ''
    const name = this.name(tree.persons[tree.slots[place.child].person])
    if (place.kind === 'more') {
      const more = this.key('familyTree.moreOf', { more: this.gap(tree, place), name })
      return `${more}. ${this.key('familyTree.follow')}`
    }
    return this.key(`familyTree.unknownOf.${place.side ?? 'both'}`, { name })
  }

  /** Beside a generation, by whoever of it is in view: "Gen. 12 · s. XVI", "Gen. 12 · s. XVI–XVII". */
  ruler(tree: FamilyTree): (generation: number, inView: readonly TreeMark[]) => string {
    const persons = new Map(tree.persons.map((person) => [person.id, person]))
    return (generation, inView) => {
      const span = birthCenturies(inView.map(({ key }) => persons.get(key)!))
      const at = { generation: String(generation) }
      if (span === null) return this.key('familyTree.ruler', at)
      const [from, to] = [span.from, span.to].map((century) =>
        centuryText(century, this.phrases.language())
      )
      return from === to
        ? this.key('familyTree.rulerCentury', { ...at, century: to })
        : this.key('familyTree.rulerCenturies', { ...at, from, to })
    }
  }

  /** The marks work out their words when a card asks for them: most are never read. */
  drawing(tree: FamilyTree): TreeDrawing {
    const { slots, partners, children, persons } = tree
    const times = new Map<number, number>()
    for (const { person } of [...slots, ...partners, ...children]) {
      if (person >= 0) times.set(person, (times.get(person) ?? 0) + 1)
    }
    const parents = { id: 'parents' as const, label: this.key('familyTree.otherParents') }
    const mark = (id: string, at: number) => {
      const others = (times.get(at) ?? 1) - 1
      const repeated = { id: 'repeated' as const, label: this.elsewhere(others) }
      return new PersonMark(this, id, persons[at], this.portraits.of(persons[at].id), [
        ...(others > 0 ? [repeated] : []),
        ...(persons[at].otherParents > 0 ? [parents] : []),
      ])
    }
    return {
      ancestors: slots.map((place) => {
        const person = persons[place.person]
        const one =
          place.kind === 'person'
            ? mark(markId(place), place.person)
            : place.kind === 'reference'
              ? new ReferenceMark(this, place, person, this.portraits.of(person.id))
              : new EdgeMark(this, tree, place)
        return Object.assign(one, { generation: place.generation, child: place.child })
      }),
      partners: partners.map(({ person }) => mark(besideId('p', persons, person), person)),
      children: children.map(({ person, partner }) =>
        Object.assign(mark(besideId('c', persons, person), person), { partner })
      ),
    }
  }

  /** In how many more places of the drawing somebody is. */
  elsewhere(others: number): string {
    // It runs for everybody who is drawn, and most are there once.
    return others > 0 ? this.counted('familyTree.repeated', others) : ''
  }

  /** "Mostrar más: van 300 de 4,095". */
  rowsLeft(shown: number, all: number): string {
    const [some, total] = [shown, all].map((count) => numberText(count, this.phrases.language()))
    return this.key('familyTree.moreRows', { shown: some, all: total })
  }

  /** "Mostrar los de antes: del 301 en adelante". */
  rowsBefore(from: number): string {
    return this.key('familyTree.earlierRows', { from: numberText(from, this.phrases.language()) })
  }

  readonly higher = (count: number): string => this.counted('familyTree.higher', count)

  readonly generation = (generation: number): string =>
    this.key('familyTree.generation', { generation: String(generation) })
}
