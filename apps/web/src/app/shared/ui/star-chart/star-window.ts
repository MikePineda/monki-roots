export interface StarPoint {
  x: number
  y: number
}

export interface StarStage {
  width: number
  height: number
}

/** What part of the sky is seen: how much larger than the whole of it, and where the pole is, in pixels. */
export interface StarWindow {
  scale: number
  x: number
  y: number
}

/** The whole sky fills the stage. */
const WHOLE = 1
/** In a tree of tens of thousands two neighbours are under a pixel apart; this makes room for a finger. */
export const MAX_SCALE = 64
/** Pixels between the rim and the edge of the stage. */
const MARGIN = 6

/** Pixels from the pole to the rim. */
export function rimRadius({ width, height }: StarStage, scale: number): number {
  return Math.max(1, Math.min(width, height) / 2 - MARGIN) * scale
}

export function wholeSky(stage: StarStage): StarWindow {
  return { scale: WHOLE, x: stage.width / 2, y: stage.height / 2 }
}

/** Larger or smaller around a point of the screen, which stays under the fingers. */
export function zoomed(
  { scale, x, y }: StarWindow,
  factor: number,
  around: StarPoint,
  stage: StarStage
): StarWindow {
  const next = Math.min(MAX_SCALE, Math.max(WHOLE, scale * factor))
  const ratio = next / scale
  return keptOn(
    { scale: next, x: around.x - (around.x - x) * ratio, y: around.y - (around.y - y) * ratio },
    stage
  )
}

export function moved({ scale, x, y }: StarWindow, by: StarPoint, stage: StarStage): StarWindow {
  return keptOn({ scale, x: x + by.x, y: y + by.y }, stage)
}

/** A point of the sky in the middle of the stage, as far as the rim allows. */
export function centredOn(at: StarPoint, scale: number, stage: StarStage): StarWindow {
  const next = Math.min(MAX_SCALE, Math.max(WHOLE, scale))
  const radius = rimRadius(stage, next)
  return keptOn(
    { scale: next, x: stage.width / 2 - at.x * radius, y: stage.height / 2 - at.y * radius },
    stage
  )
}

/** Where a point of the sky is on the screen. */
export function onScreen({ scale, x, y }: StarWindow, at: StarPoint, stage: StarStage): StarPoint {
  const radius = rimRadius(stage, scale)
  return { x: x + at.x * radius, y: y + at.y * radius }
}

/** The rim cannot be pulled past where it is in the whole sky: there is nothing beyond it. */
function keptOn({ scale, x, y }: StarWindow, stage: StarStage): StarWindow {
  const [left, top] = [stage.width / 2, stage.height / 2]
  const most = rimRadius(stage, scale) - rimRadius(stage, WHOLE)
  const kept = (at: number, middle: number) => middle + Math.min(most, Math.max(-most, at - middle))
  return { scale, x: kept(x, left), y: kept(y, top) }
}
