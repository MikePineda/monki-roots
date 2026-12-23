import { NO_PERSON, personIndex } from '@monkiroots/shared'
import type { AnnotatedTree } from '../tree/annotated_tree'

/** The rings of the fan on a card: with fewer it looks empty, and with more nobody can tell them apart. */
const FEWEST_RINGS = 5
const MOST_RINGS = 7

/** Which places of the fan somebody dead fills. */
export interface CardFan {
  generations: number
  /** Ahnentafel positions: 2 for the father, 3 for the mother… */
  known: number[]
}

/**
 * The place of somebody alive is like one that nobody fills. Their own ancestors
 * are counted, as in every other count of a card. `null` without any.
 */
export function cardFan({ graph }: AnnotatedTree, viewerId: string): CardFan | null {
  const rows = new Int32Array(2 ** (MOST_RINGS + 1)).fill(NO_PERSON)
  rows[1] = personIndex(graph, viewerId)
  const known: number[] = []
  for (let position = 2; position < rows.length; position++) {
    const child = rows[position >> 1]
    if (child === NO_PERSON) continue
    const row = (position % 2 === 0 ? graph.fatherOf : graph.motherOf)[child]
    rows[position] = row
    if (row !== NO_PERSON && !graph.persons[row].living) known.push(position)
  }
  const farthest = known.at(-1)
  if (farthest === undefined) return null
  return { generations: Math.max(FEWEST_RINGS, 31 - Math.clz32(farthest)), known }
}
