import {
  placedNames,
  ringsWithRoom,
  starRadius,
  type Box,
  type StarName,
  type StarSky,
} from './star-marks'
import { onScreen, rimRadius, type StarStage, type StarWindow } from './star-window'

const TONES = [
  'surface-1',
  'ink-1',
  'ink-2',
  'ink-3',
  'hairline',
  'hairline-strong',
  'accent',
] as const
export type StarTone = (typeof TONES)[number]

/** The tokens a canvas needs, as the browser resolves them where the chart is. */
export interface StarInk {
  colours: Record<StarTone, string>
  /** As the `font` of a canvas, with the height of a line in pixels. */
  name: { font: string; line: number }
  caption: { font: string; line: number }
}

export type StarPen = Pick<
  CanvasRenderingContext2D,
  | 'font'
  | 'fillStyle'
  | 'strokeStyle'
  | 'lineWidth'
  | 'lineJoin'
  | 'textAlign'
  | 'textBaseline'
  | 'beginPath'
  | 'moveTo'
  | 'lineTo'
  | 'arc'
  | 'rect'
  | 'fill'
  | 'stroke'
  | 'setLineDash'
  | 'fillText'
  | 'strokeText'
  | 'measureText'
>

/** A canvas knows no tokens. `probe` is in the page, inside the theme of the chart. */
export function readInk(probe: HTMLElement): StarInk {
  const style = probe.ownerDocument.defaultView!.getComputedStyle(probe)
  const colour = (tone: StarTone) => {
    probe.style.color = `var(--${tone})`
    return style.color
  }
  const type = (token: string, face: string) => {
    probe.style.font = `var(--${token})`
    const { fontWeight, fontSize, lineHeight } = style
    const family = style.getPropertyValue(`--family-${face}`).trim()
    return { font: `${fontWeight} ${fontSize} ${family}`, line: parseFloat(lineHeight) }
  }
  return {
    colours: Object.fromEntries(TONES.map((tone) => [tone, colour(tone)])) as StarInk['colours'],
    name: type('type-sky', 'sans'),
    caption: type('type-caption', 'sans'),
  }
}

/** Pixels between two rings, and between two that say their generation. */
const RING_ROOM = 9
const RING_NAME_ROOM = 24
/** Lines of the nearest generations are darker. */
const BRIGHT = 3
/** Below this a bar would hide its star. */
const LEAST_DOUBLE = 1.4
/** A smaller outline has no hole: until the sky is enlarged it is a paler grain of dust. */
const LEAST_HOLLOW = 1.3
const TURN = 2 * Math.PI

/** The rings, the lines and the stars: what takes time. `stage` can be larger than what is seen. */
export function paintSky(
  pen: StarPen,
  sky: StarSky,
  ink: StarInk,
  { window, radius, stage }: { window: StarWindow; radius: number; stage: StarStage }
): void {
  const { colours } = ink
  const { x, y, hangsFrom, magnitudes, isHollow, isDouble } = sky
  const [across, down] = [
    (star: number) => window.x + x[star] * radius,
    (star: number) => window.y + y[star] * radius,
  ]
  pen.setLineDash([])

  pen.beginPath()
  for (const ring of ringsWithRoom(sky.radii, radius, RING_ROOM)) {
    circle(pen, window.x, window.y, sky.radii[ring] * radius)
  }
  stroke(pen, colours.hairline, 1)
  pen.beginPath()
  circle(pen, window.x, window.y, radius)
  stroke(pen, colours['ink-2'], 1.5)
  pen.beginPath()
  circle(pen, window.x, window.y, radius - 3.5)
  stroke(pen, colours['hairline-strong'], 0.8)

  // Where the great-grandparents are, and from there to the rim.
  const from = (sky.radii[3] ?? 1) * radius
  pen.beginPath()
  for (const angle of sky.boundaries) {
    const [left, up] = [-Math.sin(angle), -Math.cos(angle)]
    pen.moveTo(window.x + left * from, window.y + up * from)
    pen.lineTo(window.x + left * (radius - 4), window.y + up * (radius - 4))
  }
  pen.setLineDash([2, 5])
  stroke(pen, colours['ink-3'], 1)
  pen.setLineDash([])

  for (const isNear of [false, true]) {
    pen.beginPath()
    for (let star = 1; star < x.length; star++) {
      if (magnitudes[star] <= BRIGHT !== isNear) continue
      const child = hangsFrom[star]
      const [x1, y1, x2, y2] = [across(child), down(child), across(star), down(star)]
      if (Math.max(x1, x2) < 0 || Math.min(x1, x2) > stage.width) continue
      if (Math.max(y1, y2) < 0 || Math.min(y1, y2) > stage.height) continue
      pen.moveTo(x1, y1)
      pen.lineTo(x2, y2)
    }
    // Thousands of lines side by side would be a stain.
    const isDust = !isNear && starRadius(5, window.scale) < 1
    stroke(pen, colours[isDust ? 'hairline' : 'hairline-strong'], isNear ? 1.1 : 0.6)
  }

  // One path for each size: tens of thousands of stars are ten strokes of the pen.
  for (let magnitude = 5; magnitude >= 1; magnitude--) {
    const size = starRadius(magnitude, window.scale)
    const drawn: number[] = []
    for (let star = 1; star < x.length; star++) {
      if (magnitudes[star] !== magnitude) continue
      const [left, top] = [across(star), down(star)]
      const isSeen =
        left > -size && left < stage.width + size && top > -size && top < stage.height + size
      if (isSeen) drawn.push(star)
    }
    if (drawn.length === 0) continue
    if (size >= LEAST_DOUBLE) {
      pen.beginPath()
      for (const star of drawn) {
        if (isDouble[star] !== 1) continue
        pen.moveTo(across(star) - size * 2.2, down(star))
        pen.lineTo(across(star) + size * 2.2, down(star))
      }
      stroke(pen, colours['ink-1'], Math.max(0.8, size / 4))
    }
    pen.beginPath()
    for (const star of drawn) {
      if (isHollow[star] !== 1) dot(pen, across(star), down(star), size)
    }
    pen.fillStyle = colours['ink-1']
    pen.fill()
    pen.beginPath()
    for (const star of drawn) {
      if (isHollow[star] !== 1) continue
      if (size < LEAST_HOLLOW) dot(pen, across(star), down(star), size)
      else circle(pen, across(star), down(star), size)
    }
    pen.fillStyle = colours[size < LEAST_HOLLOW ? 'ink-3' : 'surface-1']
    pen.fill()
    if (size >= LEAST_HOLLOW) stroke(pen, colours['ink-2'], Math.max(0.8, size / 3))
  }
}

/** What stays sharp while the sky moves under it: the pole, the words and the selection. */
export function paintOver(
  pen: StarPen,
  sky: StarSky,
  names: readonly StarName[],
  /** Who the pole is, written under it. Empty for nothing. */
  poleName: string,
  selected: number | null,
  ink: StarInk,
  window: StarWindow,
  stage: StarStage
): void {
  const { colours } = ink
  const radius = rimRadius(stage, window.scale)
  const pole = starRadius(1, window.scale)
  pen.setLineDash([])
  pen.beginPath()
  circle(pen, window.x, window.y, pole * 1.7)
  pen.fillStyle = colours['surface-1']
  pen.fill()
  stroke(pen, colours['ink-1'], 1.5)
  pen.beginPath()
  circle(pen, window.x, window.y, pole * 0.8)
  pen.fillStyle = colours['ink-1']
  pen.fill()

  pen.textAlign = 'center'
  pen.lineJoin = 'round'
  pen.textBaseline = 'middle'
  // Nothing crosses the seam: a name on the other side would belong to somebody else.
  const { x: seam, y: poleAt } = window
  const written: Box[] = [{ left: seam - 1, right: seam + 1, top: poleAt - radius, bottom: poleAt }]
  for (const ring of ringsWithRoom(sky.radii, radius, RING_NAME_ROOM)) {
    const [text, y] = [String(ring), window.y - sky.radii[ring] * radius]
    write(pen, text, window.x, y, ink.caption, 'ink-2', ink)
    const [half, up] = [pen.measureText(text).width / 2 + 2, ink.caption.line / 2]
    written.push({ left: window.x - half, right: window.x + half, top: y - up, bottom: y + up })
  }

  if (poleName !== '') {
    const y = window.y + pole * 1.7 + ink.name.line / 2 + 2
    write(pen, poleName, window.x, y, ink.name, 'ink-1', ink)
    const [half, up] = [pen.measureText(poleName).width / 2 + 4, ink.name.line / 2]
    written.push({ left: window.x - half, right: window.x + half, top: y - up, bottom: y + up })
  }

  const lineOf = (index: number) => (index === 0 ? ink.name : ink.caption)
  const placed = placedNames(
    names,
    window,
    stage,
    (lines) => {
      const widths = lines.map((line, index) => {
        pen.font = lineOf(index).font
        return pen.measureText(line).width
      })
      const height = lines.reduce((sum, _, index) => sum + lineOf(index).line, 0)
      return { width: Math.max(...widths) + 8, height }
    },
    written
  )
  for (const { lines, x, y } of placed) {
    let top = y
    for (const [index, line] of lines.entries()) {
      const type = lineOf(index)
      write(pen, line, x, top + type.line / 2, type, index === 0 ? 'ink-1' : 'ink-2', ink)
      top += type.line
    }
  }

  if (selected !== null && selected < sky.x.length) {
    const at = onScreen(window, { x: sky.x[selected], y: sky.y[selected] }, stage)
    const around = Math.max(10, starRadius(sky.magnitudes[selected], window.scale) * 1.6 + 4)
    pen.beginPath()
    circle(pen, at.x, at.y, around)
    stroke(pen, colours['surface-1'], 7)
    stroke(pen, colours.accent, 3)
  }
}

function stroke(pen: StarPen, colour: string, width: number): void {
  pen.strokeStyle = colour
  pen.lineWidth = width
  pen.stroke()
}

/** On a halo of the plate, or the lines would run through the letters. */
function write(
  pen: StarPen,
  text: string,
  x: number,
  y: number,
  { font }: { font: string },
  tone: StarTone,
  { colours }: StarInk
): void {
  pen.font = font
  pen.strokeStyle = colours['surface-1']
  pen.lineWidth = 5
  pen.strokeText(text, x, y)
  pen.fillStyle = colours[tone]
  pen.fillText(text, x, y)
}

function circle(pen: StarPen, x: number, y: number, radius: number): void {
  pen.moveTo(x + radius, y)
  pen.arc(x, y, Math.max(0, radius), 0, TURN)
}

/** Nobody can tell a square of two pixels from a circle, and it is drawn much faster. */
function dot(pen: StarPen, x: number, y: number, radius: number): void {
  if (radius > 1.2) circle(pen, x, y, radius)
  else pen.rect(x - radius, y - radius, 2 * radius, 2 * radius)
}
