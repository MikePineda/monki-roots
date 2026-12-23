import type { ShareCardDrawing } from './share-card-drawing'
import {
  CARD_FORMATS,
  CARD_SAFE_AREA,
  CARD_WIDTH,
  layoutShareCard,
  type CardFormat,
  type ShareCardContent,
} from './share-card-layout'
import type { MeasureText } from './share-card-marks'
import { wrap } from './share-card-text'

/** Wider than either font of the app, so what fits here fits there. */
const measure: MeasureText = (text, { size }) => [...text].length * size * 0.52

const SHORT: ShareCardContent = {
  headline: 'La vida más larga',
  figure: '97 años',
  lines: ['Nadie vivió más que Quimbo Tarnablix.'],
  origin: 'Del árbol de mi familia',
}
const LONG_NAME = 'Benigno Valdeluna de la Peñaluz y Monteniebla, señor de Tarn Hollow y Vexmouth'
const LONG: ShareCardContent = {
  ...SHORT,
  headline: 'Con hijos a la edad más avanzada entre los antepasados de la familia',
  figure: 'más de 9 mil trillones',
  lines: [
    `Según las fechas del árbol, ninguno de tus antepasados tuvo un hijo a mayor edad que ${LONG_NAME}: tenía alrededor de 71 años cuando nació ${LONG_NAME}, en 50\u00a0a.\u00a0C.`,
    `Termina en ${LONG_NAME}, un nombre que ya es leyenda.`,
  ],
}
const CARDS: [string, ShareCardContent][] = [
  ['short', SHORT],
  ['long', LONG],
  ['without a figure', { ...LONG, figure: null }],
  ['one endless word', { ...SHORT, lines: ['Á'.repeat(90)] }],
  ['a long origin', { ...SHORT, origin: `Del árbol de ${LONG_NAME}` }],
]

const FORMATS = Object.keys(CARD_FORMATS) as CardFormat[]
const IN_BOTH = CARDS.flatMap((card) => FORMATS.map((format) => [...card, format] as const))

const layoutOf = (content: ShareCardContent, format: CardFormat = 'post') => {
  const layout = layoutShareCard(content, measure, format)
  expect(layout).not.toBeNull()
  return layout!
}
/** Of the figure and of the first sentence, however many lines each takes. */
const bodySizes = (content: ShareCardContent) => [
  ...new Set(
    layoutOf(content)
      .runs.filter(({ font }) => font.face === 'display')
      .map(({ font }) => font.size)
  ),
]

describe('layoutShareCard', () => {
  it.each(IN_BOTH)(
    'test_a_long_sentence_is_wrapped_and_never_leaves_the_card: %s, %s',
    (...row) => {
      const [, content, format] = row
      const { runs, boxes, rings } = layoutOf(content, format)
      const { height: cardHeight } = CARD_FORMATS[format]
      let bottom = CARD_SAFE_AREA
      for (const { text, x, y, font, tabular } of runs) {
        expect(x).toBeGreaterThan(CARD_SAFE_AREA)
        expect(x + measure(text, font, tabular)).toBeLessThan(CARD_WIDTH - CARD_SAFE_AREA)
        // Each line is under the one before, and all of them above the edge.
        expect(y - font.size * 0.75, text).toBeGreaterThan(bottom)
        bottom = y
        expect(y + font.size * 0.27).toBeLessThan(cardHeight - CARD_SAFE_AREA)
      }
      const [paper, ...marks] = boxes
      expect(paper).toMatchObject({ x: 0, y: 0, width: CARD_WIDTH, height: cardHeight })
      for (const { x, y, width, height } of marks) {
        expect(Math.min(x, y)).toBeGreaterThanOrEqual(CARD_SAFE_AREA)
        expect(x + width).toBeLessThanOrEqual(CARD_WIDTH - CARD_SAFE_AREA + 0.001)
        expect(y + height).toBeLessThanOrEqual(cardHeight - CARD_SAFE_AREA + 0.001)
      }
      for (const { x, y, radius } of rings) {
        expect(x + radius).toBeLessThan(CARD_WIDTH - CARD_SAFE_AREA)
        expect(y + radius).toBeLessThan(cardHeight - CARD_SAFE_AREA)
      }
      // Nothing is cut: every letter is on the card.
      const letters = (texts: (string | null)[]) => texts.join('').replace(/[^\S\u00a0]/g, '')
      const { headline, figure, lines, origin } = content
      expect(letters(runs.map(({ text }) => text))).toBe(
        letters([headline, figure, ...lines, origin])
      )
    }
  )

  it('test_a_long_name_wraps_between_words', () => {
    const words = new Set(
      [LONG.headline, LONG.figure, ...LONG.lines, LONG.origin].join(' ').split(' ')
    )
    for (const { text } of layoutOf(LONG).runs) {
      for (const word of text.split(' ')) expect(words).toContain(word)
    }
  })

  it('test_the_text_steps_down_and_the_figure_leads', () => {
    const [figure, sentence] = bodySizes(SHORT)
    const [longFigure, longSentence] = bodySizes(LONG)

    expect(figure).toBeGreaterThan(2 * sentence)
    expect(longFigure).toBeLessThan(figure)
    expect(longSentence).toBeLessThan(sentence)
    expect(Math.min(...bodySizes(LONG))).toBeGreaterThanOrEqual(32)
  })

  it('test_a_year_before_the_common_era_stays_whole', () => {
    const texts = layoutOf(LONG).runs.map(({ text }) => text)

    expect(texts.some((text) => text.includes('50\u00a0a.\u00a0C.'))).toBe(true)
  })

  it('test_years_and_long_numbers_have_figures_of_one_width', () => {
    const tabular = (figure: string) =>
      layoutOf({ ...SHORT, figure }).runs.find(({ text }) => text === figure)?.tabular

    expect(tabular('1,284')).toBe(true)
    expect(tabular('1240')).toBe(true)
    expect(tabular('31')).toBe(false)
    expect(tabular('50\u00a0a.\u00a0C.')).toBe(false)
    expect(tabular('97 años')).toBe(false)
  })

  it.each(FORMATS)(
    'test_a_text_without_end_ends_in_an_ellipsis_at_the_smallest_size: %s',
    (format) => {
      const endless = { ...SHORT, lines: ['palabra '.repeat(400)] }
      const said = layoutOf(endless, format).runs.filter(({ font }) => font.face === 'display')

      expect(said.at(-1)!.text).toMatch(/[a-z]…$/)
      expect(said.at(-1)!.font.size).toBe(Math.min(...said.map(({ font }) => font.size)))
      // Only what does not fit is cut.
      const words = layoutOf(endless, format).runs.map(({ text }) => text)
      expect(words).toContain(SHORT.headline)
      expect(words).toContain(SHORT.origin)
      // As late as possible: half as much again would not be there.
      expect(said.map(({ text }) => text).join(' ').length).toBeGreaterThan(400)
    }
  )

  it('test_a_figure_that_is_a_very_long_name_still_makes_a_card', () => {
    const { runs } = layoutOf({ ...SHORT, figure: 'Maestro '.repeat(15).trim() })
    expect(runs.filter(({ font }) => font.weight === 500 && font.size > 60).at(-1)!.text).toMatch(
      /…$/
    )
    expect(runs.map(({ text }) => text).join(' ')).toContain(SHORT.lines[0].split(' ').at(-1)!)
  })

  it('test_a_broken_word_keeps_its_accents', () => {
    const letter = 'e\u0301'
    const lines = wrap(letter.repeat(7), 3, (text) => text.replace(/\u0301/g, '').length, true)

    expect(lines).toEqual([letter.repeat(3), letter.repeat(3), letter])
    expect(wrap('abcd', 3, (text) => text.length, false)).toBeNull()
  })
})

const bars = (count: number, label: string) =>
  Array.from({ length: count }, (_, at) => ({
    ...{ label, count: '1,284', share: (at + 1) / count, isChosen: at === 2 },
  }))
const entries = (...texts: string[]) =>
  texts.map((text, at) => ({ number: String(at + 1), text, isMissing: at === 1 }))
const square = (x: number, y: number) => `M${x} ${y}h400v400h-400Z`
const WORLD: Extract<ShareCardDrawing, { kind: 'map' }>['world'] = {
  ...{ width: 8000, height: 4160, outline: 'M0 0h8000v4160h-8000Z', graticule: 'M0 0' },
  land: 'M0 0',
  countries: [
    { code: 'MX', point: [1700, 1700], box: [1500, 1500, 1900, 1900], path: square(1500, 1500) },
    { code: 'ES', point: [3900, 1200], box: [3700, 1000, 4100, 1400], path: square(3700, 1000) },
    { code: 'FR', point: [4100, 900], box: [3900, 700, 4300, 1100], path: square(3900, 700) },
    { code: 'VA', point: [3000, 1500] },
  ],
}
const DRAWINGS: Record<string, ShareCardDrawing> = {
  'fan of 5': { kind: 'fan', generations: 5, known: [2, 3, 62] },
  'fan of 7': {
    kind: 'fan',
    generations: 7,
    known: Array.from({ length: 200 }, (_, at) => at + 2),
  },
  'sky': {
    ...{ kind: 'sky', x: [0, -400, 400, -950], y: [0, 0, 0, 0] },
    ...{ hangsFrom: [-1, 0, 0, 1], magnitudes: [1, 1, 1, 5] },
  },
  'map': {
    kind: 'map',
    world: WORLD,
    shades: [
      { code: 'MX', tone: 'class-4' },
      { code: 'ES', tone: 'class-1' },
      { code: 'FR', tone: 'guess' },
      { code: 'VA', tone: 'class-1' },
    ],
    frame: ['MX', 'ES'],
  },
  'one period': { kind: 'periods', bars: bars(1, 'Siglo XVIII') },
  'seven periods': { kind: 'periods', bars: bars(7, '100–51\u00a0a.\u00a0C.') },
  'one generation': { kind: 'generations', rows: bars(1, 'papás') },
  'ten generations': { kind: 'generations', rows: bars(10, '10th great-grandparents') },
  'two surnames': { kind: 'ledger', entries: entries('Vexley', 'no aparece aquí') },
  'eight surnames': { kind: 'ledger', entries: entries(...Array<string>(8).fill('Tarnablix')) },
  'sixteen surnames': { kind: 'ledger', entries: entries(...Array<string>(16).fill('Vexley')) },
  'an endless surname': {
    kind: 'ledger',
    entries: entries('Á'.repeat(120), ...Array<string>(15).fill('Vexley')),
  },
  'a surname the fonts lack': {
    kind: 'ledger',
    entries: entries('தமிழ்ச்செல்வன்', '山田', 'ვეფხვაძე'),
  },
  'one step': { kind: 'steps', steps: 1 },
  'a hundred steps': { kind: 'steps', steps: 120 },
}
const DRAWN = Object.entries(DRAWINGS).flatMap(([name, drawing]) =>
  FORMATS.map((format) => [name, format, drawing] as const)
)
const drawnCard = (drawing: ShareCardDrawing, lines = LONG.lines.slice(1)) => ({
  ...{ ...SHORT, figure: null, drawing, lines },
})

describe('a card with a drawing', () => {
  it.each(DRAWN)('test_a_drawing_keeps_clear_of_the_words: %s, %s', (_, format, drawing) => {
    const { runs, boxes, rings, shapes } = layoutOf(drawnCard(drawing), format)
    const { height, top, bottom } = CARD_FORMATS[format]
    for (const { text, x, y, font, tabular } of runs) {
      expect(x, text).toBeGreaterThanOrEqual(128)
      expect(x + measure(text, font, tabular), text).toBeLessThanOrEqual(CARD_WIDTH - 128 + 0.001)
      expect(y - font.size * 0.75).toBeGreaterThan(top)
      expect(y).toBeLessThan(bottom)
    }
    // The first sentence is under everything that is drawn.
    const sentence = runs.find(({ text }) => text.startsWith('Termina en'))!
    const over = sentence.y - sentence.font.size
    const isFrame = ({ y, width }: { y: number; width: number }) =>
      y < top + 5 || y + 0 > sentence.y || width === CARD_WIDTH
    const drawn = boxes.slice(1).filter((box) => !isFrame(box) && box.x >= 128 && box.x < 952)
    for (const box of drawn) {
      expect(box.y + box.height).toBeLessThan(over)
      expect(box.x + box.width).toBeLessThanOrEqual(952.001)
    }
    for (const ring of rings.slice(0, -4)) expect(ring.y + ring.radius).toBeLessThan(over)
    for (const { clip } of shapes) {
      if (clip) expect(clip.y + clip.height).toBeLessThan(over)
    }
    expect(height).toBeGreaterThan(bottom)
  })

  it.each(FORMATS)('test_an_endless_surname_and_a_strange_script_are_whole: %s', (format) => {
    for (const name of ['an endless surname', 'a surname the fonts lack']) {
      const drawing = DRAWINGS[name]
      const letters = layoutOf(drawnCard(drawing), format).runs.map(({ text }) => text)
      const said = drawing.kind === 'ledger' ? drawing.entries.map(({ text }) => text) : []
      for (const text of said)
        expect(letters.join('').replaceAll(' ', '')).toContain(text.replaceAll(' ', ''))
    }
    // An ancestor with an endless name, under the line of their descent.
    const { runs } = layoutOf(drawnCard({ kind: 'steps', steps: 9 }, ['Á'.repeat(120)]), format)
    expect(runs.map(({ text }) => text).join('')).toContain('Á'.repeat(120))
  })

  it.each([...CARDS.map(([name, card]) => [name, card] as const)])(
    'test_the_story_format_keeps_its_content_inside_the_safe_area: %s',
    (_, content) => {
      const cards = [content, ...Object.values(DRAWINGS).map((drawing) => drawnCard(drawing))]
      for (const card of cards) {
        const { runs, boxes, rings, shapes } = layoutOf(card, 'story')
        for (const { y, font } of runs) {
          expect(y - font.size * 0.78).toBeGreaterThanOrEqual(250)
          expect(y + font.size * 0.27).toBeLessThanOrEqual(1920 - 340)
        }
        // The border of the card is all there is outside.
        const inside = boxes.filter(({ x, y }) => x >= 128 && x < 952 && y > 64 && y < 1850)
        expect(inside.length).toBeGreaterThan(1)
        for (const { y, height } of inside) {
          expect(y).toBeGreaterThanOrEqual(250)
          expect(y + height).toBeLessThanOrEqual(1580)
        }
        for (const { y, radius } of rings) {
          expect(y - radius).toBeGreaterThanOrEqual(250)
          expect(y + radius).toBeLessThanOrEqual(1580)
        }
        for (const { y, scale, clip } of shapes) {
          // The fan is a square of 360 units.
          expect(clip?.y ?? y).toBeGreaterThanOrEqual(clip ? 250 : 0)
          expect(clip ? clip.y + clip.height : y + 180 * scale).toBeLessThanOrEqual(1580)
        }
      }
    }
  )

  it('test_a_story_is_laid_out_again_and_not_stretched', () => {
    const fan = DRAWINGS['fan of 7']
    const scaleOf = (format: CardFormat) =>
      layoutOf(drawnCard(fan, SHORT.lines.slice()), format).shapes[0].scale
    const sentence = (format: CardFormat) =>
      layoutOf({ ...SHORT, figure: null }, format).runs.find(({ font }) => font.face === 'display')!

    expect(scaleOf('story')).toBeGreaterThan(scaleOf('post') * 1.1)
    expect(sentence('story').font.size).toBeGreaterThan(sentence('post').font.size)
  })

  it('test_the_name_of_an_ancestor_leads_their_card', () => {
    const sizeUnder = (name: string) =>
      layoutOf(drawnCard(DRAWINGS[name], ['Quimbo Vexley'])).runs.find(
        ({ text }) => text === 'Quimbo Vexley'
      )!.font.size

    expect(sizeUnder('one step')).toBeGreaterThan(sizeUnder('fan of 5') * 1.4)
  })

  it.each(FORMATS.flatMap((format) => [[16, 60, format] as const, [8, 120, format] as const]))(
    'test_very_long_surnames_still_make_a_card: %s of %s letters, %s',
    (count, length, format) => {
      const long = (at: number) => `${String.fromCharCode(65 + at)}${'a\u0301'.repeat(length - 1)}`
      const names = Array.from({ length: count }, (_, at) => long(at))
      names[1] = 'Vexley'
      const drawing: ShareCardDrawing = { kind: 'ledger', entries: entries(...names) }
      const { runs } = layoutOf(drawnCard(drawing), format)

      for (const { text, x, y, font } of runs) {
        expect(x + measure(text, font, false)).toBeLessThanOrEqual(CARD_WIDTH - 128 + 0.001)
        expect(y).toBeLessThan(CARD_FORMATS[format].bottom)
        // An accent stays on its letter also where the name is cut.
        expect(text).not.toMatch(/^\u0301|a…/)
      }
      const letters = runs.map(({ text }) => text)
      expect(letters).toContain('Vexley')
      // The sentence is whole: the names give way first, and only where there is no room for them.
      expect(letters.join(' ')).toContain('un nombre que ya es leyenda.')
      if (format === 'post') expect(letters.some((text) => text.endsWith('…'))).toBe(true)
      for (const at of names.keys()) {
        if (at !== 1)
          expect(letters.some((text) => text.startsWith(names[at].slice(0, 9)))).toBe(true)
      }
    }
  )

  it('test_the_centre_of_the_fan_is_ink_like_every_recorded_place', () => {
    const { rings } = layoutOf(drawnCard({ kind: 'fan', generations: 5, known: [2] }))

    // The last four are the mark of the card. A white centre would look like an empty place.
    expect(rings.slice(0, -4)).toEqual([expect.objectContaining({ line: null })])
  })

  it('test_a_filled_place_of_the_fan_is_ink_and_an_empty_one_a_line', () => {
    const { shapes, runs } = layoutOf(drawnCard({ kind: 'fan', generations: 5, known: [2, 9] }))

    expect(shapes).toHaveLength(62)
    expect(shapes.filter(({ fill }) => fill === 'ink-1')).toHaveLength(2)
    expect(shapes.filter(({ fill }) => fill === undefined)).toHaveLength(60)
    // Nobody is named, not even by initials.
    expect(runs.map(({ text }) => text)).toEqual([
      ...[SHORT.headline, ...runs.slice(1, -1).map(({ text }) => text), SHORT.origin],
    ])
  })

  it('test_every_star_of_a_card_is_ink_inside_the_rim_and_only_its_size_differs', () => {
    const { shapes, rings, runs } = layoutOf(drawnCard(DRAWINGS['sky']))
    const [lines, ...stars] = shapes

    expect(lines.path).toBe('M0 0L-400 0M0 0L400 0M-400 0L-950 0')
    expect(stars.map(({ path, fill }) => [path.split('M').length - 1, fill])).toEqual([
      [2, 'ink-1'],
      [1, 'ink-1'],
    ])
    const [rim] = rings
    expect(950 * lines.scale).toBeLessThan(rim.radius)
    // Nobody is named, and no ring says a generation.
    expect(runs.some(({ text }) => /^\d+$/.test(text))).toBe(false)
  })

  it('test_a_country_that_is_a_guess_is_hatched', () => {
    const { shapes, rings } = layoutOf(drawnCard(DRAWINGS['map']))

    expect(shapes.filter(({ hatch }) => hatch)).toHaveLength(1)
    expect(shapes.filter(({ fill }) => fill === 'ramp-6')).toHaveLength(1)
    // The one without a shape has a mark, and the river its four rings.
    expect(rings.length).toBeGreaterThan(4)
  })
})
