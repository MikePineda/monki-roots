export interface MapPoint {
  x: number
  y: number
}

/** Left, top, right and bottom, in the units of the drawing. */
export type MapBox = readonly [left: number, top: number, right: number, bottom: number]

export interface MapSize {
  width: number
  height: number
}

/** What part of the drawing is seen: `scale` pixels for each unit, moved by `x` and `y` pixels. */
export interface MapWindow {
  scale: number
  x: number
  y: number
}

/** The drawing has whole units: enlarged beyond this, the coasts would show it. */
export const MAX_SCALE = 1
/** Pixels between what is framed and the edge. */
const MARGIN = 18
/** Units: one small country alone is shown with its neighbours. */
export const LEAST_FRAME = 700

/** The smallest scale: the whole world, from side to side. */
export function wholeScale(stage: MapSize, world: MapSize): number {
  return Math.min(stage.width / world.width, stage.height / world.height)
}

/** The whole world, in the middle. */
export function wholeWorld(stage: MapSize, world: MapSize): MapWindow {
  return keptOn({ scale: wholeScale(stage, world), x: 0, y: 0 }, stage, world)
}

/** The closest look at all of the boxes; without any, the whole world. */
export function framed(boxes: readonly MapBox[], stage: MapSize, world: MapSize): MapWindow {
  if (boxes.length === 0) return wholeWorld(stage, world)
  const left = Math.min(...boxes.map((box) => box[0]))
  const top = Math.min(...boxes.map((box) => box[1]))
  const right = Math.max(...boxes.map((box) => box[2]))
  const bottom = Math.max(...boxes.map((box) => box[3]))
  const scale = Math.min(
    (stage.width - 2 * MARGIN) / Math.max(LEAST_FRAME, right - left),
    (stage.height - 2 * MARGIN) / Math.max(LEAST_FRAME, bottom - top)
  )
  const middle = { x: (left + right) / 2, y: (top + bottom) / 2 }
  return centredOn(middle, scale, stage, world)
}

export function centredOn(
  { x, y }: MapPoint,
  scale: number,
  stage: MapSize,
  world: MapSize
): MapWindow {
  const next = Math.min(MAX_SCALE, Math.max(wholeScale(stage, world), scale))
  const at = { scale: next, x: stage.width / 2 - x * next, y: stage.height / 2 - y * next }
  return keptOn(at, stage, world)
}

/** Larger or smaller around a point of the screen, which stays under the fingers. */
export function zoomed(
  { scale, x, y }: MapWindow,
  factor: number,
  around: MapPoint,
  stage: MapSize,
  world: MapSize
): MapWindow {
  const next = Math.min(MAX_SCALE, Math.max(wholeScale(stage, world), scale * factor))
  const ratio = next / scale
  const at = {
    scale: next,
    x: around.x - (around.x - x) * ratio,
    y: around.y - (around.y - y) * ratio,
  }
  return keptOn(at, stage, world)
}

export function moved(
  { scale, x, y }: MapWindow,
  by: MapPoint,
  stage: MapSize,
  world: MapSize
): MapWindow {
  return keptOn({ scale, x: x + by.x, y: y + by.y }, stage, world)
}

/** Where a point of the drawing is on the screen. */
export function onScreen({ scale, x, y }: MapWindow, [left, top]: readonly number[]): MapPoint {
  return { x: left * scale + x, y: top * scale + y }
}

/** The world never leaves the screen; a side it does not fill stays in the middle. */
function keptOn({ scale, x, y }: MapWindow, stage: MapSize, world: MapSize): MapWindow {
  const kept = (offset: number, length: number, drawn: number) =>
    drawn <= length ? (length - drawn) / 2 : Math.min(0, Math.max(length - drawn, offset)) + 0
  return {
    scale,
    x: kept(x, stage.width, world.width * scale),
    y: kept(y, stage.height, world.height * scale),
  }
}
