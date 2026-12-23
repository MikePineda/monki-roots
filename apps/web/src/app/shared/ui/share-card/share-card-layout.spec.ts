import {
  CARD_HEIGHT,
  CARD_SAFE_AREA,
  CARD_WIDTH,
  layoutShareCard,
  wrap,
  type MeasureText,
  type ShareCardContent,
} from './share-card-layout'

/** Wider than either font of the app, so what fits here fits there. */
const measure: MeasureText = (text, { size }) => [...text].length * size * 0.52

const SHORT: ShareCardContent = {
  headline: 'La vida más larga',
  figure: '97 años',
  lines: ['Nadie vivió más que Quimbo Tarnablix.'],
  treeName: 'Familia Glimworth',
  origin: 'Del árbol de la familia',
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
  treeName: LONG_NAME,
}
const CARDS: [string, ShareCardContent][] = [
  ['short', SHORT],
  ['long', LONG],
  ['without a figure', { ...LONG, figure: null }],
  ['without the name of the tree', { ...LONG, treeName: null }],
  ['one endless word', { ...SHORT, lines: ['Á'.repeat(90)] }],
  ['an endless name of a tree', { ...SHORT, treeName: 'W'.repeat(40) }],
]

const layoutOf = (content: ShareCardContent) => {
  const layout = layoutShareCard(content, measure)
  expect(layout).not.toBeNull()
  return layout!
}
const bodySizes = (content: ShareCardContent) =>
  layoutOf(content)
    .runs.filter(({ font }) => font.face === 'display')
    .map(({ font }) => font.size)

describe('layoutShareCard', () => {
  it.each(CARDS)('test_a_long_sentence_is_wrapped_and_never_leaves_the_card: %s', (_, content) => {
    const { runs, boxes, rings } = layoutOf(content)
    let bottom = CARD_SAFE_AREA
    for (const { text, x, y, font, tabular } of runs) {
      expect(x).toBeGreaterThan(CARD_SAFE_AREA)
      expect(x + measure(text, font, tabular)).toBeLessThan(CARD_WIDTH - CARD_SAFE_AREA)
      // Each line is under the one before, and all of them above the edge.
      expect(y - font.size * 0.75, text).toBeGreaterThan(bottom)
      bottom = y
      expect(y + font.size * 0.27).toBeLessThan(CARD_HEIGHT - CARD_SAFE_AREA)
    }
    const [paper, ...marks] = boxes
    expect(paper).toMatchObject({ x: 0, y: 0, width: CARD_WIDTH, height: CARD_HEIGHT })
    for (const { x, y, width, height } of marks) {
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(CARD_SAFE_AREA)
      expect(x + width).toBeLessThanOrEqual(CARD_WIDTH - CARD_SAFE_AREA + 0.001)
      expect(y + height).toBeLessThanOrEqual(CARD_HEIGHT - CARD_SAFE_AREA + 0.001)
    }
    for (const { x, y, radius } of rings) {
      expect(x + radius).toBeLessThan(CARD_WIDTH - CARD_SAFE_AREA)
      expect(y + radius).toBeLessThan(CARD_HEIGHT - CARD_SAFE_AREA)
    }
    // Nothing is cut: every letter is on the card.
    const letters = (texts: (string | null)[]) => texts.join('').replace(/[^\S\u00a0]/g, '')
    const { headline, figure, lines, origin, treeName } = content
    expect(letters(runs.map(({ text }) => text))).toBe(
      letters([headline, figure, ...lines, origin, treeName])
    )
  })

  it('test_a_long_name_wraps_between_words', () => {
    const words = new Set(
      [LONG.headline, LONG.figure, ...LONG.lines, LONG.origin, LONG.treeName].join(' ').split(' ')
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

  it('test_a_text_that_cannot_fit_has_no_card_instead_of_a_cut_one', () => {
    expect(layoutShareCard({ ...SHORT, lines: ['palabra '.repeat(400)] }, measure)).toBeNull()
  })

  it('test_a_broken_word_keeps_its_accents', () => {
    const letter = 'e\u0301'
    const lines = wrap(letter.repeat(7), 3, (text) => text.replace(/\u0301/g, '').length, true)

    expect(lines).toEqual([letter.repeat(3), letter.repeat(3), letter])
    expect(wrap('abcd', 3, (text) => text.length, false)).toBeNull()
  })
})
