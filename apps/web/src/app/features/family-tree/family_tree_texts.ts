import { Injectable, inject } from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { PortraitStore } from '../../core/portrait/portrait.store'
import type { FamilyTree, FamilyTreePerson } from '../../core/tree/tree_view_models'
import type { FamilyTreePlace } from '../../domain/family_tree/family_tree'
import { numberText } from '../../domain/number_text'
import type { NestedPhrase } from '../../domain/phrase'
import { pluralKey } from '../../domain/plural_key'
import { shortKinship } from '../../domain/tree/kinship_phrase'
import { personYears } from '../../domain/tree/person_line'
import type { TreeDrawing } from '../../shared/ui/family-tree/family-tree-marks'
import { EdgeMark, PersonMark } from './family_tree_marks'

/** After the number of a place, for what stands above it. */
const ABOVE = '+'

/** Of a place, in the drawing and in the table. */
export function markId({ kind, number }: FamilyTreePlace): string {
  return kind === 'end' || kind === 'more' ? number + ABOVE : number
}

/** What this page says of persons and of gaps, in the language of the app. */
@Injectable()
export class FamilyTreeTexts {
  readonly phrases = inject(PhraseTexts)
  private readonly portraits = inject(PortraitStore)

  key(key: string, params: NestedPhrase['params'] = {}): string {
    return this.phrases.key(key, params)
  }

  /** "262 generaciones más": a key with `.one` and `.other`. */
  counted(key: string, count: number): string {
    const language = this.phrases.language()
    return this.key(pluralKey(key, count, language), { count: numberText(count, language) })
  }

  /** Never empty: the server can hide who is living, and somebody may have no name. */
  name({ name, living }: { name: string; living: boolean }): string {
    return name.trim() || this.key(living ? 'thread.living' : 'thread.unnamed')
  }

  years(person: FamilyTreePerson): string | null {
    const [years] = personYears(person, this.phrases.language())
    return years ? this.phrases.say(years) : null
  }

  kinship({ kinship }: FamilyTreePerson): string {
    return this.phrases.say(shortKinship(kinship, this.phrases.language()))
  }

  /** What a card says under the name. */
  lines(person: FamilyTreePerson): string[] {
    const years = this.years(person)
    return [
      ...(years === null ? [] : [years]),
      ...(person.living ? [this.key('fan.livingShort')] : []),
      ...(person.reliability === 'legendary' ? [this.key('person.legendary')] : []),
    ]
  }

  /** Whom nobody recorded, or how much is known beyond the edge. */
  gap({ slots, persons }: FamilyTree, place: FamilyTreePlace): string {
    if (place.kind === 'more') {
      return this.counted('familyTree.more', persons[slots[place.child].person].above)
    }
    return this.key(place.kind === 'end' ? 'familyTree.end' : 'familyTree.unknown')
  }

  gapOf(tree: FamilyTree, place: FamilyTreePlace): string {
    const name = this.name(tree.persons[tree.slots[place.child].person])
    if (place.kind === 'more') {
      const more = this.key('familyTree.moreOf', { more: this.gap(tree, place), name })
      return `${more}. ${this.key('familyTree.follow')}`
    }
    return this.key(`familyTree.unknownOf.${place.side ?? 'both'}`, { name })
  }

  /** The marks work out their words when a card asks for them: most are never read. */
  drawing(tree: FamilyTree): TreeDrawing {
    const { slots, partners, children, persons } = tree
    const times = new Map<number, number>()
    for (const { person } of [...slots, ...partners, ...children]) {
      if (person >= 0) times.set(person, (times.get(person) ?? 0) + 1)
    }
    const [repeated, parents] = [
      { id: 'repeated' as const, label: this.key('familyTree.repeated') },
      { id: 'parents' as const, label: this.key('familyTree.otherParents') },
    ]
    const mark = (id: string, at: number) =>
      new PersonMark(this, id, persons[at], this.portraits.of(persons[at].id), [
        ...((times.get(at) ?? 0) > 1 ? [repeated] : []),
        ...(persons[at].otherParents > 0 ? [parents] : []),
      ])
    return {
      ancestors: slots.map((place) => {
        const one =
          place.kind === 'person'
            ? mark(markId(place), place.person)
            : new EdgeMark(this, tree, place)
        return Object.assign(one, { generation: place.generation, child: place.child })
      }),
      partners: partners.map(({ person }) => mark(`p ${persons[person].id}`, person)),
      children: children.map(({ person, partner }) =>
        Object.assign(mark(`c ${persons[person].id}`, person), { partner })
      ),
    }
  }

  /** "Mostrar más: van 300 de 4,095". */
  rowsLeft(shown: number, all: number): string {
    const [some, total] = [shown, all].map((count) => numberText(count, this.phrases.language()))
    return this.key('familyTree.moreRows', { shown: some, all: total })
  }

  readonly higher = (count: number): string => this.counted('familyTree.higher', count)

  readonly generation = (generation: number): string =>
    this.key('familyTree.generation', { generation: String(generation) })
}
