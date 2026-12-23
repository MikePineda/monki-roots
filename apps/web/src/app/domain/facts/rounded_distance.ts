/**
 * Kilometres as somebody would say them. The coordinates of a birthplace are
 * those of a town or of a whole region, so the last figures mean nothing.
 */
export function roundedDistance(kilometres: number): number {
  const step = kilometres < 10 ? 1 : kilometres < 1000 ? 10 : 100
  return Math.max(1, Math.round(kilometres / step) * step)
}
