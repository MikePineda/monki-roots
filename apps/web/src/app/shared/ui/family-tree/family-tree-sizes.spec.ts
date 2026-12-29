import {
  fittingName,
  linesOf,
  referenceSize,
  referenceWidth,
  sizeOf,
  faceOf,
  focusFace,
  focusFrom,
  focusSize,
  widthOf,
} from './family-tree-sizes'

describe('the sizes of the cards of the family tree', () => {
  it.each([
    [164, 1, 'full'],
    [163, 1, 'small'],
    [84, 1, 'small'],
    [83, 1, 'mini'],
    [40, 1, 'mini'],
    [39, 1, 'dot'],
    // Larger letters need more room for a name; a face does not.
    [164, 2, 'mini'],
    [168, 2, 'small'],
  ] as const)('test_the_pixels_of_a_card_say_what_it_is: %d at %d', (pixels, text, size) => {
    expect(sizeOf(pixels, text)).toBe(size)
  })

  it('test_a_generation_is_even_and_only_the_focus_has_a_larger_face', () => {
    expect(faceOf('full', 148)).toBe(80)
    expect(faceOf('small', 80)).toBeGreaterThanOrEqual(52)
    expect(faceOf('small', 80)).toBeLessThanOrEqual(60)
    expect(faceOf('mini', widthOf('mini', 40, 1))).toBe(34)
    expect(focusFace('full', 220)).toBeGreaterThan(faceOf('full', 148))
    // Drawn elsewhere, or missing: another line of words under a smaller face.
    expect(faceOf('small', 80, true)).toBeLessThan(faceOf('small', 80))
  })

  it('test_the_focus_has_its_name_from_farther_away_than_anybody_else', () => {
    const from = focusFrom(1)

    expect(sizeOf(from, 1)).toBe('mini')
    expect(focusSize(1.5, from, 1)).toBe('small')
    expect(focusSize(1.5, 84, 1)).toBe('full')
  })

  it.each([
    ['Zelpha Glimworth', 20, 1],
    ['Zelpha Glimworth', 10, 2],
    ['Benigno Valdeluna de la Peñaluz y Monteniebla', 16, 4],
    ['Aaaaaaaaaaaaaaaaaaaaaaaa', 10, 3],
  ])('test_a_name_wraps_whole_words: %s in %d letters', (name, letters, lines) => {
    expect(linesOf(name, letters)).toBe(lines)
  })

  it('test_somebody_who_is_drawn_elsewhere_never_has_a_whole_card', () => {
    expect((['full', 'small', 'mini', 'dot'] as const).map(referenceSize)).toEqual([
      ...['small', 'small', 'mini', 'dot'],
    ])
    for (const size of ['mini', 'dot'] as const) {
      expect(referenceWidth(size, 50, 1)).toBeLessThan(0.75 * widthOf(size, 50, 1))
    }
  })

  it('test_a_window_that_was_moved_to_another_layout_has_the_same_cards', () => {
    // 164 through a factor and back.
    expect(sizeOf(164 * 0.75 ** 5 * (1 / 0.75) ** 5 - 1e-10, 1)).toBe('full')
  })

  it('test_a_small_card_shows_the_first_name_that_fits', () => {
    const names = ['María Inés Glimworth', 'María', 'M. G.']

    expect(names.map((_, at) => fittingName(names, [200, 50, 20][at], 1))).toEqual(names)
    expect(fittingName(names, 50, 2)).toBe('M. G.')
    expect(fittingName([], 50, 1)).toBe('')
  })
})
