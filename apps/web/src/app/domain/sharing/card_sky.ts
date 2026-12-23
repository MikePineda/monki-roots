import { treeStats } from '@monkiroots/shared'
import { skyLayout } from '../sky/sky_layout'
import { spanningTree } from '../sky/spanning_tree'
import { starMagnitude } from '../sky/star_magnitude'
import type { AnnotatedTree } from '../tree/annotated_tree'

/** Of the way from the pole to the rim: finer than a pixel of the card. */
const THOUSANDTHS = 1000

/**
 * The sky of the page without a word on who is in it. A hollow or a double star says
 * something of its person, and there are none here: a star is a recorded place and nothing else.
 */
export interface CardSky {
  /** In thousandths of the way from the pole, `y` downwards. The pole comes first. */
  x: Int16Array
  y: Int16Array
  /** The star its line goes to; -1 for the pole. */
  hangsFrom: Int32Array
  /** By generation, from 1 to 5. */
  magnitudes: Uint8Array
  /** The same two numbers as the card of the tree in numbers. */
  ancestors: number
  generations: number
}

/** Every recorded ancestor, alive or not: with one star less, somebody would be missing. */
export function cardSky({ graph }: AnnotatedTree, viewerId: string): CardSky {
  const stars = spanningTree(graph, viewerId)
  const { x, y } = skyLayout(stars)
  const { distinctAncestors, deepestGeneration } = treeStats(graph, viewerId)
  return {
    x: Int16Array.from(x, (at) => Math.round(at * THOUSANDTHS)),
    y: Int16Array.from(y, (at) => Math.round(at * THOUSANDTHS)),
    hangsFrom: stars.hangsFrom,
    magnitudes: Uint8Array.from(stars.generations, starMagnitude),
    ancestors: distinctAncestors,
    generations: deepestGeneration,
  }
}
