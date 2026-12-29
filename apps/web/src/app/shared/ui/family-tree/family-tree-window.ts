import { FULL_FROM, SMALL_FROM, nameFrom } from './family-tree-sizes'
import type { TreeBox, TreeLayout, TreeSpot } from './family-tree-layout'

export interface TreePoint {
  x: number
  y: number
}

/** Pixels that the drawing has; the first ones from the top can be under its controls. */
export interface TreeStage {
  width: number
  height: number
  top: number
  /** Kept free at both sides, for a notch. */
  side?: number
  /** What is over the drawing at the bottom left. */
  corner?: { width: number; height: number }
}

/** How near the drawing is, and where the foot of the focus is on the stage. */
export interface TreeWindow extends TreePoint {
  /** Pixels of one room of the layout. */
  zoom: number
}

const MARGIN = 10
/** The part of the stage that the drawing cannot leave empty. */
const KEPT = 0.3

/** All of it, in the middle, however small that makes everybody. */
export function wholeWindow({ box, text }: TreeLayout, stage: TreeStage): TreeWindow {
  const across = stage.width - 2 * (stage.side ?? 0)
  const [width, height] = [across - 2 * MARGIN, stage.height - stage.top - 2 * MARGIN]
  const zoom = Math.min(
    FULL_FROM * text,
    width / (box.right - box.left),
    height / (box.bottom - box.top)
  )
  return {
    zoom,
    x: (stage.width - (box.left + box.right) * zoom) / 2,
    y: (stage.height + stage.top - (box.top + box.bottom) * zoom) / 2,
  }
}

/** From all of it in sight to a whole card for the smallest. */
export function zoomLimits(layout: TreeLayout, stage: TreeStage) {
  let nearest = 0
  for (const { room, fullFrom, focusFullFrom } of layout.rows.values()) {
    nearest = Math.max(nearest, Math.max(fullFrom, focusFullFrom) / room)
  }
  const whole = wholeWindow(layout, stage).zoom
  return {
    least: Math.min(whole, SMALL_FROM * layout.text),
    most: nearest * 1.1,
  }
}

/** So near that somebody has a name on the card. */
export function namingZoom({ rows, text }: TreeLayout, { row }: TreeSpot): number {
  return (SMALL_FROM * 1.15 * text) / rows.get(row)!.room
}

export function moved(window: TreeWindow, by: TreePoint): TreeWindow {
  return { ...window, x: window.x + by.x, y: window.y + by.y }
}

/** Some of the drawing always stays on the stage. */
export function keptIn(window: TreeWindow, box: TreeBox, stage: TreeStage): TreeWindow {
  const { zoom } = window
  const kept = (at: number, from: number, to: number, length: number) =>
    Math.min(length * (1 - KEPT) - from * zoom, Math.max(length * KEPT - to * zoom, at))
  return {
    zoom,
    x: kept(window.x, box.left, box.right, stage.width),
    y: kept(window.y, box.top, box.bottom, stage.height),
  }
}

/** Nearer or farther around a point of the stage, which stays where it is. */
export function zoomedAround(at: TreePoint, window: TreeWindow, zoom: number): TreeWindow {
  const ratio = zoom / window.zoom
  return {
    zoom,
    x: at.x - (at.x - window.x) * ratio,
    y: at.y - (at.y - window.y) * ratio,
  }
}

/** With somebody at a point of the stage. */
export function centredOn(
  { rows }: TreeLayout,
  spot: TreeSpot,
  zoom: number,
  at: TreePoint
): TreeWindow {
  return { zoom, x: at.x - spot.x * zoom, y: at.y - rows.get(spot.row)!.foot * zoom }
}

/** The least move that brings a part of the drawing, in pixels, into the stage. */
export function showing(window: TreeWindow, part: TreeBox, stage: TreeStage): TreeWindow {
  const along = (at: number, from: number, to: number, start: number, end: number) => {
    if (at + from >= start + MARGIN && at + to <= end - MARGIN) return at
    if (to - from > end - start - 2 * MARGIN) return end - MARGIN - to
    return at + from < start + MARGIN ? start + MARGIN - from : end - MARGIN - to
  }
  return {
    zoom: window.zoom,
    x: along(window.x, part.left, part.right, 0, stage.width),
    y: along(window.y, part.top, part.bottom, stage.top, stage.height),
  }
}

/** Whether a card has its name and is not lost among lines much longer than itself. */
export function isReadable({ rows, text }: TreeLayout, { row }: TreeSpot, zoom: number): boolean {
  const { room, isNear } = rows.get(row)!
  const pixels = room * zoom
  return pixels >= (isNear ? nameFrom(text) : SMALL_FROM * text) && pixels <= 2 * FULL_FROM * text
}

/**
 * A part of the way between two windows, from 0 to 1. The size changes by the same factor
 * in each moment, and one point of the stage stays under the eye all the way.
 */
export function approached(from: TreeWindow, to: TreeWindow, progress: number): TreeWindow {
  const eased = 1 - (1 - progress) ** 3
  const zoom = from.zoom * (to.zoom / from.zoom) ** eased
  const share = to.zoom === from.zoom ? eased : (zoom - from.zoom) / (to.zoom - from.zoom)
  return { zoom, x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }
}
