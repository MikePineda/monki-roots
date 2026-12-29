import { afterFreeTime } from './free-time'
import { drawnTexts } from './share-card-drawing'
import {
  CARD_FORMATS,
  CARD_WIDTH,
  layoutShareCard,
  type CardFormat,
  type ShareCardContent,
} from './share-card-layout'
import type { CardFont } from './share-card-marks'
import {
  canvasFont,
  paintShareCard,
  readPaper,
  textMeasure,
  type CardPaper,
} from './share-card-painter'

/**
 * Milliseconds in which the device was free (`afterFreeTime`). A connection that hangs
 * answers nothing, not even an error.
 */
export const LONGEST_WAIT_FOR_FONTS = 3000

/** One of each file a card is drawn with; the weights share a file. */
const FACES: CardFont[] = [
  { face: 'display', weight: 400, size: 40 },
  { face: 'display', weight: 500, size: 40 },
  { face: 'interface', weight: 400, size: 40 },
  { face: 'interface', weight: 500, size: 40 },
  { face: 'interface', weight: 600, size: 40 },
]

/** The fonts took too long. `arrived` says when they are there after all. */
export class FontsAreLate extends Error {
  constructor(readonly arrived: Promise<void>) {
    super('The fonts of the card take too long')
  }
}

/**
 * The card as a PNG, drawn on this device. It fails rather than use another
 * font, and when the fonts take too long. A text that does not fit is shortened. A canvas writes
 * nothing about the reader or the device; Safari adds the size and the colour space as EXIF.
 */
export async function shareCardImage(
  page: Document,
  content: ShareCardContent,
  format: CardFormat = 'post'
): Promise<Blob> {
  const { fonts } = page
  const paper = readPaper(page)
  const said = [
    ...[content.headline, content.figure, ...content.lines],
    ...(content.drawing ? drawnTexts(content.drawing) : []),
    // The last one is where a text is cut.
    ...[content.origin, '0123456789…'],
  ].join(' ')
  await soonEnough(loadFaces(fonts, paper, said), () => areHere(fonts, paper, said))

  const canvas = page.createElement('canvas')
  canvas.width = CARD_WIDTH
  canvas.height = CARD_FORMATS[format].height
  const pen = canvas.getContext('2d')
  if (pen === null) throw new Error('This browser cannot draw')
  const layout = layoutShareCard(content, textMeasure(pen, paper), format)
  if (layout === null) throw new Error('There is nothing to draw')
  paintShareCard(pen, layout, paper)
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (image) => (image ? resolve(image) : reject(new Error('The image was not written'))),
      'image/png'
    )
  )
}

/** All at once: one after the other, a slow start would leave most of the files unasked for. */
async function loadFaces(fonts: FontFaceSet, paper: CardPaper, said: string): Promise<void> {
  const loaded = await Promise.all(FACES.map((face) => fonts.load(canvasFont(face, paper), said)))
  if (loaded.some(({ length }) => length === 0)) {
    throw new Error('The fonts of the card are not there')
  }
  await fonts.ready
}

/** Whether a text can be drawn at once, with nothing on its way. */
function areHere(fonts: FontFaceSet, paper: CardPaper, said: string): boolean {
  return FACES.every((face) => fonts.check(canvasFont(face, paper), said))
}

/**
 * Fails when the time is over. The time also passes while the device draws other cards, and
 * in Safari the end of it can come before the answer that the fonts are there: so it asks
 * once more before it gives up.
 */
function soonEnough(work: Promise<void>, isDone: () => boolean): Promise<void> {
  return new Promise((resolve, reject) => {
    const callOff = afterFreeTime(LONGEST_WAIT_FOR_FONTS, () => {
      if (isDone()) resolve()
      else reject(new FontsAreLate(work))
    })
    work.then(resolve, reject).finally(callOff)
  })
}
