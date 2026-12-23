import type { SurnameGeneration } from './surname_generations'

/** Fewer than these are a family, not a crowd: two parents nearly always have two surnames. */
export const CROWD = 20
/** "Nearly every one": eight in ten. */
export const NEARLY_ALL = 0.8

/** The part of those with a surname who share it with nobody of their generation, 0 to 1. */
export function unsharedPart({ unshared, withSurname }: SurnameGeneration): number {
  return withSurname === 0 ? 0 : unshared / withSurname
}

/**
 * Where surnames stop drawing families and become a blur: the first generation
 * with at least `CROWD` ancestors with a surname, `NEARLY_ALL` of whom carry one
 * that nobody else of that generation has. `isBlur` is `false` when none gets
 * there, and then it is the one that comes closest; `null` without a crowd.
 */
export function surnameBlur(
  generations: readonly SurnameGeneration[]
): { generation: SurnameGeneration; isBlur: boolean } | null {
  const crowds = generations.filter(({ withSurname }) => withSurname >= CROWD)
  if (crowds.length === 0) return null
  const first = crowds.find((one) => unsharedPart(one) >= NEARLY_ALL)
  if (first !== undefined) return { generation: first, isBlur: true }
  const closest = crowds.reduce((best, one) =>
    unsharedPart(one) > unsharedPart(best) ? one : best
  )
  return { generation: closest, isBlur: false }
}
