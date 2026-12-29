import { shareablePersonId } from '../tree/device_only_person'
import { LEAST_TREE_GENERATIONS, MOST_TREE_GENERATIONS } from './family_tree'
import { isPlaceNumber, MOST_OPENINGS, type PlaceNumber } from './tree_opening'

export const DEFAULT_TREE_GENERATIONS = 6

/** What is chosen on the page of the family tree. */
export interface FamilyTreeChoice {
  /** Id of the person in the middle; `null` for the viewer. */
  focus: string | null
  /** Generations drawn above the focus. */
  gen: number
  look: 'chart' | 'table'
  /** Branches opened beyond them. */
  open: PlaceNumber[]
}

/** The query of the address. `null` leaves a parameter out. */
export interface FamilyTreeQuery {
  focus: string | null
  gen: string | null
  look: string | null
  open: string | null
}

/** Takes anything, because anybody can edit an address: what it cannot read is the default. */
export function readFamilyTreeAddress(query: {
  [Name in keyof FamilyTreeQuery]?: unknown
}): FamilyTreeChoice {
  const { focus, gen, look, open } = query
  return {
    focus: typeof focus === 'string' && focus !== '' && focus.length <= 1000 ? focus : null,
    gen: typeof gen === 'string' && isDepth(gen) ? +gen : DEFAULT_TREE_GENERATIONS,
    look: look === 'table' ? 'table' : 'chart',
    open:
      typeof open === 'string'
        ? [...new Set(open.split('.').filter(isPlaceNumber))].slice(-MOST_OPENINGS)
        : [],
  }
}

function isDepth(gen: string): boolean {
  return /^\d{1,2}$/.test(gen) && +gen >= LEAST_TREE_GENERATIONS && +gen <= MOST_TREE_GENERATIONS
}

/**
 * Ids, numbers and modes, never a name: `?focus=p7&gen=5&open=1c.2f&look=table`. Whoever
 * exists on a device only is never written: without a focus the tree is around the viewer.
 */
export function familyTreeQuery({ focus, gen, look, open }: FamilyTreeChoice): FamilyTreeQuery {
  return {
    focus: focus === null ? null : shareablePersonId(focus),
    gen: gen === DEFAULT_TREE_GENERATIONS ? null : String(gen),
    look: look === 'chart' ? null : look,
    open: open.length === 0 ? null : open.join('.'),
  }
}
