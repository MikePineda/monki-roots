/** Pixels of a column and the gap to the next: enough for a finger that aims roughly. */
const LEAST_PITCH = 28
const MOST_PITCH = 56
/** Columns drawn beyond each edge, so a flick does not run into nothing. */
const BEYOND = 6
/** Columns that stay in sight on both sides of the current one. */
const AROUND = 2

/** Few columns share the width; many keep a size and the strip scrolls. */
export function pitchOf(count: number, viewport: number): number {
  return Math.min(MOST_PITCH, Math.max(LEAST_PITCH, viewport / Math.max(1, count)))
}

/** The columns to draw, as positions: `to` is not one of them. */
export function drawnColumns(
  count: number,
  pitch: number,
  viewport: number,
  left: number
): { from: number; to: number } {
  return {
    from: Math.max(0, Math.floor(left / pitch) - BEYOND),
    to: Math.min(count, Math.ceil((left + viewport) / pitch) + BEYOND),
  }
}

/** Where the strip scrolls to so that a column is in sight; it stays while it is. */
export function scrolledTo(
  at: number,
  count: number,
  pitch: number,
  viewport: number,
  left: number
): number {
  const margin = Math.min(AROUND * pitch, (viewport - pitch) / 2)
  const start = at * pitch
  if (start - margin >= left && start + pitch + margin <= left + viewport) return left
  const middle = start + pitch / 2 - viewport / 2
  return Math.max(0, Math.min(count * pitch - viewport, middle))
}

/** The bands of a column from the bottom up, in pixels: 1 of paper between two that can spare it. */
export function stacked<T extends { count: number }>(
  bands: readonly T[],
  height: number,
  floor: number
): (T & { y: number; height: number })[] {
  const total = bands.reduce((sum, { count }) => sum + count, 0)
  let y = floor
  return bands.map((band, at) => {
    const length = (band.count / total) * height
    y -= length
    const gap = at < bands.length - 1 && length > 3 ? 1 : 0
    return { ...band, y: y + gap, height: length - gap }
  })
}
