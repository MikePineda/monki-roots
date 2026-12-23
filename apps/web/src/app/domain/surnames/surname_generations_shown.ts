import { surnameBlur } from './surname_blur'
import type { SurnameGeneration } from './surname_generations'

const FEWEST = 12
const MOST = 30
/** Enough to see that the blur goes on. */
const AFTER_THE_BLUR = 4

/**
 * How many generations a phone shows before it is asked for all of them: up to the
 * blur, or the one that comes closest, and a few more. Trees have more than a hundred.
 */
export function surnameGenerationsShown(generations: readonly SurnameGeneration[]): number {
  const blur = surnameBlur(generations)
  const at = blur === null ? 0 : generations.indexOf(blur.generation) + 1
  return Math.min(generations.length, MOST, Math.max(FEWEST, at + AFTER_THE_BLUR))
}
