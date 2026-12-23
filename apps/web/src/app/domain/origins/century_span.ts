/** The first and the last year of a signed century: 11 is 1001 to 1100, -1 is 100 to 1 BCE. */
export function yearsOfCentury(century: number): { fromYear: number; toYear: number } {
  return century > 0
    ? { fromYear: (century - 1) * 100 + 1, toYear: century * 100 }
    : { fromYear: century * 100, toYear: (century + 1) * 100 - 1 }
}

/** Every century from the earliest of a list to the latest, also those not in it. There is no 0. */
export function centuriesBetween(centuries: readonly number[]): number[] {
  if (centuries.length === 0) return []
  let [first, last] = [centuries[0], centuries[0]]
  for (const century of centuries) {
    first = Math.min(first, century)
    last = Math.max(last, century)
  }
  return Array.from({ length: last - first + 1 }, (_, at) => first + at).filter(
    (century) => century !== 0
  )
}
