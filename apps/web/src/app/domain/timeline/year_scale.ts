/**
 * Years on one unbroken scale, to measure and to slide over: there is no
 * year 0, so 1 BCE (-1) is 0 there and the years of the common era stay.
 */
export function toScale(year: number): number {
  return year < 0 ? year + 1 : year
}

export function fromScale(position: number): number {
  return position > 0 ? position : position - 1
}
