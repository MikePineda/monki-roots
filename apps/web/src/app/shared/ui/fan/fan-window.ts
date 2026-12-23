import { FAN_SIZE } from './fan-geometry'

/** What part of the drawing is seen: `scale` times larger, moved by `x` and `y`. */
export interface FanWindow {
  scale: number
  x: number
  y: number
}

export interface FanPoint {
  x: number
  y: number
}

export const WHOLE_FAN: FanWindow = { scale: 1, x: 0, y: 0 }
/** Enough for the thinnest sector to be wider than a finger. */
export const MAX_SCALE = 6

/** Larger or smaller around a point, which stays under the fingers. */
export function zoomed({ scale, x, y }: FanWindow, factor: number, around: FanPoint): FanWindow {
  const next = Math.min(MAX_SCALE, Math.max(1, scale * factor))
  const ratio = next / scale
  return kept({
    scale: next,
    x: around.x - (around.x - x) * ratio,
    y: around.y - (around.y - y) * ratio,
  })
}

export function moved({ scale, x, y }: FanWindow, by: FanPoint): FanWindow {
  return kept({ scale, x: x + by.x, y: y + by.y })
}

/** Larger or smaller with a point of the drawing in the middle. */
export function zoomedOn({ scale }: FanWindow, factor: number, point: FanPoint): FanWindow {
  const next = Math.min(MAX_SCALE, Math.max(1, scale * factor))
  return kept({
    scale: next,
    x: FAN_SIZE / 2 - point.x * next,
    y: FAN_SIZE / 2 - point.y * next,
  })
}

/** Brings a point of the drawing to the middle when it is out of sight. */
export function showing(window: FanWindow, point: FanPoint): FanWindow {
  const seen = (at: number, offset: number) => {
    const shown = at * window.scale + offset
    return shown > FAN_SIZE * 0.1 && shown < FAN_SIZE * 0.9
  }
  if (window.scale === 1 || (seen(point.x, window.x) && seen(point.y, window.y))) return window
  return zoomedOn(window, 1, point)
}

/** The drawing never leaves its square. */
function kept({ scale, x, y }: FanWindow): FanWindow {
  const least = FAN_SIZE * (1 - scale)
  const inside = (offset: number) => Math.min(0, Math.max(least, offset)) + 0
  return { scale, x: inside(x), y: inside(y) }
}
