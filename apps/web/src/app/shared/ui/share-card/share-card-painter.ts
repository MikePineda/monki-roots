import type {
  CardFace,
  CardFont,
  CardLayout,
  CardRun,
  CardShape,
  CardTone,
  MeasureText,
} from './share-card-marks'

/** The tokens of the paper theme that a card uses, as the browser resolves them. */
export interface CardPaper {
  colours: Record<CardTone, string>
  /** Font lists, as in CSS. */
  families: Record<CardFace, string>
}

export type Pen = Pick<
  CanvasRenderingContext2D,
  'font' | 'fillStyle' | 'strokeStyle' | 'lineWidth' | 'textBaseline' | 'textAlign'
> &
  Pick<
    CanvasRenderingContext2D,
    | 'fillRect'
    | 'fillText'
    | 'measureText'
    | 'beginPath'
    | 'ellipse'
    | 'rect'
    | 'moveTo'
    | 'lineTo'
    | 'clip'
    | 'fill'
    | 'stroke'
    | 'save'
    | 'restore'
    | 'translate'
    | 'scale'
  >

const TONES = [
  ...['surface-0', 'surface-2', 'ink-1', 'ink-2', 'hairline'],
  ...['ramp-1', 'ramp-2', 'ramp-3', 'ramp-4', 'ramp-6'],
] as CardTone[]

/** Pixels between the lines of a hatch. */
const HATCH_STEP = 11

/**
 * Reads the tokens on paper, whatever the theme of the page: a set of cards looks like one.
 * It asks the page and not the component, which may not be in the page yet:
 * outside of it nothing has a style.
 */
export function readPaper(page: Document): CardPaper {
  const paper = page.createElement('span')
  paper.hidden = true
  paper.dataset['theme'] = 'light'
  page.body.append(paper)
  const style = page.defaultView!.getComputedStyle(paper)
  // A token says `light-dark(…)`; only a real property has the colour it stands for.
  const colour = (tone: CardTone) => {
    paper.style.color = `var(--${tone})`
    return style.color
  }
  const colours = Object.fromEntries(TONES.map((tone) => [tone, colour(tone)]))
  const families = {
    display: style.getPropertyValue('--family-card-serif').trim(),
    interface: style.getPropertyValue('--family-card-sans').trim(),
  }
  paper.remove()
  return { colours: colours as CardPaper['colours'], families }
}

/** As the `font` of a canvas. */
export function canvasFont({ face, weight, size }: CardFont, { families }: CardPaper): string {
  return `${weight} ${size}px ${families[face]}`
}

export function textMeasure(pen: Pen, paper: CardPaper): MeasureText {
  return (text, font, tabular) => {
    pen.font = canvasFont(font, paper)
    return tabular
      ? cells(pen, text).reduce((sum, { width }) => sum + width, 0)
      : pen.measureText(text).width
  }
}

export function paintShareCard(pen: Pen, layout: CardLayout, paper: CardPaper): void {
  pen.textBaseline = 'alphabetic'
  pen.textAlign = 'left'
  for (const { x, y, width, height, tone } of layout.boxes) {
    pen.fillStyle = paper.colours[tone]
    pen.fillRect(x, y, width, height)
  }
  for (const shape of layout.shapes) paintShape(pen, shape, paper)
  for (const { x, y, radius, line, tone = 'ink-1' } of layout.rings) {
    pen.fillStyle = pen.strokeStyle = paper.colours[tone]
    pen.beginPath()
    pen.ellipse(x, y, radius, radius, 0, 0, 2 * Math.PI)
    if (line === null) pen.fill()
    else {
      pen.lineWidth = line
      pen.stroke()
    }
  }
  for (const run of layout.runs) paintRun(pen, run, paper)
}

function paintShape(
  pen: Pen,
  { path, x, y, scale, clip, fill, hatch, line }: CardShape,
  { colours }: CardPaper
): void {
  const shape = new Path2D(path)
  pen.save()
  if (clip) {
    pen.beginPath()
    pen.rect(clip.x, clip.y, clip.width, clip.height)
    pen.clip()
  }
  if (hatch && clip) {
    pen.save()
    pen.translate(x, y)
    pen.scale(scale, scale)
    pen.clip(shape)
    // Back to pixels of the card: the hatch is the same in every country.
    pen.scale(1 / scale, 1 / scale)
    pen.translate(-x, -y)
    pen.beginPath()
    for (let from = clip.x - clip.height; from < clip.x + clip.width; from += HATCH_STEP) {
      pen.moveTo(from, clip.y + clip.height)
      pen.lineTo(from + clip.height, clip.y)
    }
    pen.strokeStyle = colours[hatch]
    pen.lineWidth = 3
    pen.stroke()
    pen.restore()
  }
  pen.translate(x, y)
  pen.scale(scale, scale)
  if (fill) {
    pen.fillStyle = colours[fill]
    pen.fill(shape)
  }
  if (line) {
    pen.strokeStyle = colours[line.tone]
    pen.lineWidth = line.width / scale
    pen.stroke(shape)
  }
  pen.restore()
}

function paintRun(pen: Pen, run: CardRun, paper: CardPaper): void {
  pen.font = canvasFont(run.font, paper)
  pen.fillStyle = paper.colours[run.tone]
  if (!run.tabular) return pen.fillText(run.text, run.x, run.y)
  const digits = cells(pen, run.text)
  // The first one starts where the text under it does, not in the middle of its cell.
  let x = run.x - (digits[0].width - digits[0].own) / 2
  for (const { character, width, own } of digits) {
    pen.fillText(character, x + (width - own) / 2, run.y)
    x += width
  }
}

/** The characters of a number: digits take equal room, commas and points their own. */
function cells(pen: Pen, text: string): { character: string; width: number; own: number }[] {
  const widest = Math.max(...Array.from('0123456789', (digit) => pen.measureText(digit).width))
  return Array.from(text, (character) => {
    const own = pen.measureText(character).width
    return { character, own, width: /\d/.test(character) ? widest : own }
  })
}
