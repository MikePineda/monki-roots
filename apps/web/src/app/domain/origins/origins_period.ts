import type { OriginsPeriod, OriginsSummary } from './origin_counts'

/** The counts of one century; of all of them for `null` or a century without births. */
export function periodOf(
  { whole, centuries }: OriginsSummary,
  century: number | null
): OriginsPeriod {
  return centuries.find((period) => period.century === century) ?? whole
}

/**
 * The place of a century on a slider: 0 is all of them, then one step for each in
 * order. By place and not by number, because there is no century 0.
 */
export function sliderPosition({ centuries }: OriginsSummary, century: number | null): number {
  return centuries.findIndex((period) => period.century === century) + 1
}

export function centuryAt({ centuries }: OriginsSummary, position: number): number | null {
  return position < 1 ? null : (centuries.at(position - 1)?.century ?? null)
}
