import type { MapSize, MapWindow } from '../world-map/map-window'

/** How long the map takes from one view to the next, in milliseconds. */
export const GLIDE_MS = 450

/**
 * The view on the way from one to another: `progress` goes from 0 to 1. The middle of the
 * stage goes straight there, and the scale by equal ratios, so no part of it seems to rush.
 */
export function glided(
  from: MapWindow,
  to: MapWindow,
  progress: number,
  { width, height }: MapSize
): MapWindow {
  if (progress <= 0) return from
  if (progress >= 1) return to
  // Fast first, then it settles.
  const eased = 1 - (1 - progress) ** 3
  const middleOf = ({ scale, x, y }: MapWindow) => ({
    x: (width / 2 - x) / scale,
    y: (height / 2 - y) / scale,
  })
  const [a, b] = [middleOf(from), middleOf(to)]
  const scale = from.scale * (to.scale / from.scale) ** eased
  return {
    scale,
    x: width / 2 - (a.x + (b.x - a.x) * eased) * scale,
    y: height / 2 - (a.y + (b.y - a.y) * eased) * scale,
  }
}
