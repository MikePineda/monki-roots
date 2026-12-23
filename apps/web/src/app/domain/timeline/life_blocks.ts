import { lifeAxis } from './life_axis'
import type { LifeLinePerson } from './timeline_lives'
import { toScale } from './year_scale'

/** Generations that share an axis. */
const GENERATIONS_IN_BLOCK = 12
/** Fewer than this at the end of a line join the block before. */
const FEWEST_GENERATIONS = 4
/**
 * Years an axis may span, so that a life of 40 years is at least 24 px wide on
 * a phone of 360 px, whose chart has 294. A gap in the dates cuts a block short.
 */
export const MOST_BLOCK_YEARS = 490

/**
 * A line in stretches short enough to read, each to be drawn on its own axis.
 * The viewer, generation 0, goes with the first twelve.
 */
export function lifeBlocks<Person extends Pick<LifeLinePerson, 'generation' | 'life'>>(
  persons: readonly Person[],
  untilYear: number
): Person[][] {
  const fits = (block: readonly Person[]) => {
    const axis = lifeAxis(
      block.map(({ life }) => life),
      untilYear
    )
    return axis === null || toScale(axis.to) - toScale(axis.from) <= MOST_BLOCK_YEARS
  }
  const blocks: Person[][] = []
  for (const person of persons) {
    const block = blocks.at(-1)
    const isFull =
      block === undefined ||
      person.generation - Math.max(1, block[0].generation) >= GENERATIONS_IN_BLOCK
    if (isFull || !fits([...block, person])) blocks.push([person])
    else block.push(person)
  }
  const last = blocks.at(-1)
  const previous = blocks.at(-2)
  if (last && previous && last.length < FEWEST_GENERATIONS && fits([...previous, ...last])) {
    blocks.splice(-2, 2, [...previous, ...last])
  }
  return blocks
}
