import {
  CARD_HEIGHT,
  CARD_WIDTH,
  layoutShareCard,
  type CardFont,
  type ShareCardContent,
} from './share-card-layout'
import { canvasFont, paintShareCard, readPaper, textMeasure } from './share-card-painter'

/** One of each file a card is drawn with; the weights share a file. */
const FACES: CardFont[] = [
  { face: 'display', weight: 400, size: 40 },
  { face: 'display', weight: 500, size: 40 },
  { face: 'interface', weight: 400, size: 40 },
  { face: 'interface', weight: 500, size: 40 },
  { face: 'interface', weight: 600, size: 40 },
]

/**
 * The card as a PNG, drawn on this device. It fails rather than use another
 * font, and when the text does not fit. A canvas writes no metadata.
 */
export async function shareCardImage(page: Document, content: ShareCardContent): Promise<Blob> {
  const { fonts } = page
  const paper = readPaper(page)
  const said = [
    ...[content.headline, content.figure, ...content.lines],
    ...[content.origin, content.treeName, '0123456789'],
  ].join(' ')
  for (const face of FACES) {
    const loaded = await fonts.load(canvasFont(face, paper), said)
    if (loaded.length === 0) throw new Error('The fonts of the card are not there')
  }
  await fonts.ready

  const canvas = page.createElement('canvas')
  canvas.width = CARD_WIDTH
  canvas.height = CARD_HEIGHT
  const pen = canvas.getContext('2d')
  if (pen === null) throw new Error('This browser cannot draw')
  const layout = layoutShareCard(content, textMeasure(pen, paper))
  if (layout === null) throw new Error('The text does not fit on a card')
  paintShareCard(pen, layout, paper)
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (image) => (image ? resolve(image) : reject(new Error('The image was not written'))),
      'image/png'
    )
  )
}
