import { Injectable, inject } from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { PortraitStore } from '../../core/portrait/portrait.store'
import type { FamilyTree, FamilyTreePerson } from '../../core/tree/tree_view_models'
import { cardNames, monogram, shortNames } from '../../domain/fan/short_name'
import type { FamilyTreePlace } from '../../domain/family_tree/family_tree'
import { numberText } from '../../domain/number_text'
import type { NestedPhrase } from '../../domain/phrase'
import { pluralKey } from '../../domain/plural_key'
import { shortKinship } from '../../domain/tree/kinship_phrase'
import { personYears } from '../../domain/tree/person_line'
import type { TreeDrawing, TreeMark } from '../../shared/ui/family-tree/family-tree-marks'

/** After the number of a place, for what stands above it. */
const ABOVE = '+'

/** In the frame of somebody whose name nobody wrote, or who is living and hidden. */
const NO_NAME = '?'

/** The place that an edge opens: its mark says what is above that one. */
export function openedBy(markId: string): string {
  return markId.replace(ABOVE, '')
}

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
      return this.key('familyTree.moreOf', { more: this.gap(tree, place), name })
    }
    return this.key(`familyTree.unknownOf.${place.side ?? 'both'}`, { name })
  }

  drawing(tree: FamilyTree, generations: number): TreeDrawing {
    const { slots, partners, children, persons } = tree
    const times = new Map<number, number>()
    for (const { person } of [...slots, ...partners, ...children]) {
      if (person >= 0) times.set(person, (times.get(person) ?? 0) + 1)
    }
    const mark = (id: string, person: number, isFocus = false): TreeMark =>
      this.mark(id, persons[person], (times.get(person) ?? 0) > 1, isFocus)
    return {
      generations,
      known: persons[slots[0].person].above,
      ancestors: slots.map((place) => ({
        ...(place.kind === 'person'
          ? mark(markId(place), place.person, place.generation === 0)
          : this.edge(tree, place)),
        ...{ generation: place.generation, child: place.child },
      })),
      partners: partners.map(({ person }) => mark(`p ${persons[person].id}`, person)),
      children: children.map(({ person, partner }) => ({
        ...mark(`c ${persons[person].id}`, person),
        partner,
      })),
    }
  }

  /** For the edge of a drawing without room for all of it. */
  readonly beyond = (count: number): string => this.counted('familyTree.beyond', count)

  private mark(id: string, person: FamilyTreePerson, isTwice: boolean, isFocus: boolean): TreeMark {
    const [name, lines] = [this.name(person), this.lines(person)]
    const actions = [
      ...(isTwice ? [{ id: 'repeated' as const, label: this.key('familyTree.repeated') }] : []),
      ...(person.otherParents > 0
        ? [{ id: 'parents' as const, label: this.key('familyTree.otherParents') }]
        : []),
    ]
    const short = shortNames(person)
    return {
      ...{ id, key: person.id, kind: 'person', name, lines, actions },
      shortNames:
        short.length > 0 ? short : [this.key('fan.livingShort')].filter(() => person.living),
      cardNames: cardNames(person),
      // Of the name as it is shown, never of what the server hid.
      initials: monogram(person.name) || NO_NAME,
      legendary: person.reliability === 'legendary',
      portrait: this.portraits.of(person.id),
      label: [
        name,
        this.kinship(person),
        ...lines,
        ...actions.map(({ label }) => label),
        ...(isFocus ? [this.key('fan.seePerson')] : []),
      ].join('. '),
    }
  }

  private edge(tree: FamilyTree, place: FamilyTreePlace): TreeMark {
    const id = markId(place)
    const { above } = tree.persons[tree.slots[place.child].person]
    return {
      ...{ id, key: id, kind: place.kind, name: this.gap(tree, place), lines: [] },
      shortNames: place.kind === 'more' ? [`+${numberText(above, this.phrases.language())}`] : [],
      label: this.gapOf(tree, place),
    }
  }
}
