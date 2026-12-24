import { MOST_TREE_GENERATIONS } from './family_tree'
import { isPlaceNumber, MOST_OPENINGS, type PlaceNumber } from './tree_opening'

export const DEFAULT_TREE_GENERATIONS = 4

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
    gen:
      typeof gen === 'string' && /^\d$/.test(gen) && +gen >= 1 && +gen <= MOST_TREE_GENERATIONS
        ? +gen
        : DEFAULT_TREE_GENERATIONS,
    look: look === 'table' ? 'table' : 'chart',
    open:
      typeof open === 'string'
        ? [...new Set(open.split('.').filter(isPlaceNumber))].slice(-MOST_OPENINGS)
        : [],
  }
}

/** Ids, numbers and modes, never a name: `?focus=p7&gen=5&open=1c.2f&look=table`. */
export function familyTreeQuery({ focus, gen, look, open }: FamilyTreeChoice): FamilyTreeQuery {
  return {
    focus,
    gen: gen === DEFAULT_TREE_GENERATIONS ? null : String(gen),
    look: look === 'chart' ? null : look,
    open: open.length === 0 ? null : open.join('.'),
  }
}
