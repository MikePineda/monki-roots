import { deviceOnlyKind, shareablePersonId } from '../../domain/tree/device_only_person'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import type { FamilyTree, FamilyTreePerson } from '../../core/tree/tree_view_models'
import { monogram, shortNames } from '../../domain/fan/short_name'
import { uniqueGrandparent } from '../../domain/fan/unique_grandparent'
import type { FamilyTreePlace } from '../../domain/family_tree/family_tree'
import { numberText } from '../../domain/number_text'
import type { BranchSlot } from '../../shared/ui/branch/branch'
import type { FaceImage } from '../../shared/ui/face/face'
import type { TreeMark } from '../../shared/ui/family-tree/family-tree-marks'
import { markId, type FamilyTreeTexts } from './family_tree_texts'
import { isSaidToLive } from '../../domain/tree/said_to_live'

/** The viewer's parents and grandparents keep their place, whoever they are. */
const MISSED_UP_TO = 2

/** In the circle of somebody whose name nobody wrote, or who is living and hidden. */
const NO_NAME = '?'

/**
 * Somebody with a face. A drawing can have thousands, and a stage has room for some dozens, so
 * what only a face says is worked out when one asks.
 */
export class PersonMark implements TreeMark {
  readonly kind: 'person' | 'reference' = 'person'
  readonly key: string
  readonly name: string
  readonly legendary: boolean
  readonly you: boolean
  /** A relative of the viewer who exists on this device only. */
  readonly missing: boolean

  constructor(
    protected readonly texts: FamilyTreeTexts,
    readonly id: string,
    protected readonly person: FamilyTreePerson,
    readonly portrait: FaceImage | undefined,
    readonly actions: NonNullable<TreeMark['actions']>
  ) {
    this.key = person.id
    this.name = texts.name(person)
    this.legendary = person.reliability === 'legendary'
    this.you = person.kinship.value.kind === 'self' && !texts.speaksOfTheTree()
    this.missing = deviceOnlyKind(person.id) === 'between'
  }

  get lines(): string[] {
    return this.texts.lines(this.person)
  }

  get shortNames(): readonly string[] {
    if (this.missing) return [this.texts.missing('one')]
    if (deviceOnlyKind(this.person.id) === 'viewer') return [this.texts.key('person.you')]
    const short = shortNames(this.person)
    return short.length === 0 && isSaidToLive(this.person)
      ? [this.texts.key('fan.livingShort')]
      : short
  }

  /** The grandparent they are reached through, when there is only one. */
  get branch(): BranchSlot | undefined {
    const grandparent = uniqueGrandparent(this.person.kinship.value)
    return grandparent === null ? undefined : GRANDPARENT_SLOTS[grandparent]
  }

  /** Of the name as it is shown, never of what the server hid. */
  get initials(): string {
    if (deviceOnlyKind(this.person.id) === 'viewer') return this.texts.key('person.you')
    return monogram(this.person.name) || NO_NAME
  }

  /** Who they are, wherever they stand. */
  protected get about(): string {
    const { texts, person } = this
    return [this.name, texts.kinship(person), ...texts.lines(person)].join('. ')
  }

  get label(): string {
    return [
      this.about,
      ...this.actions.map(({ label }) => label),
      // The one in the middle leads to their page, if they have one: "you" may not.
      ...(this.id === '1' && shareablePersonId(this.person.id) !== null
        ? [this.texts.key('fan.seePerson')]
        : []),
    ].join('. ')
  }
}

/** Somebody who is drawn in full in another place, and the way there. */
export class ReferenceMark extends PersonMark {
  override readonly kind = 'reference'
  readonly home: string

  constructor(
    texts: FamilyTreeTexts,
    { number, home }: FamilyTreePlace,
    person: FamilyTreePerson,
    portrait: FaceImage | undefined
  ) {
    super(texts, number, person, portrait, [])
    this.home = home!
  }

  override get lines(): string[] {
    return [this.texts.key('familyTree.referenceShort')]
  }

  override get label(): string {
    return [this.about, this.texts.key('familyTree.reference')].join('. ')
  }
}

/** Nobody: a parent whom nobody recorded, both of them, or the way farther up a line. */
export class EdgeMark implements TreeMark {
  readonly id: string
  readonly key: string
  readonly kind: TreeMark['kind']
  readonly lines: readonly string[] = []
  readonly missing: boolean

  constructor(
    private readonly texts: FamilyTreeTexts,
    private readonly tree: FamilyTree,
    private readonly place: FamilyTreePlace
  ) {
    this.id = this.key = markId(place)
    this.kind = place.kind
    const [focus] = tree.slots
    this.missing =
      place.kind !== 'more' &&
      place.generation <= MISSED_UP_TO &&
      tree.persons[focus.person].kinship.value.kind === 'self'
  }

  get name(): string {
    if (this.missing) return this.texts.missing(this.kind === 'end' ? 'both' : 'one')
    return this.texts.gap(this.tree, this.place)
  }

  get shortNames(): readonly string[] {
    if (this.kind !== 'more') return []
    const { above } = this.tree.persons[this.tree.slots[this.place.child].person]
    return [`+${numberText(above, this.texts.phrases.language())}`]
  }

  get label(): string {
    // Of a parent that no record lacks there is nothing else to say.
    if (this.kind === 'outside') return this.name
    return this.texts.gapOf(this.tree, this.place)
  }
}
