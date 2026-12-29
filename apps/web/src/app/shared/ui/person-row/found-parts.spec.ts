import { foundParts } from './found-parts'

describe('foundParts', () => {
  const read = (name: string, ...found: [number, number][]) =>
    foundParts(name, found).map(({ text, found: isFound }) => (isFound ? `[${text}]` : text))

  it('test_a_name_nobody_looked_for_is_one_part', () => {
    expect(read('Krellia van der Krell')).toEqual(['Krellia van der Krell'])
    expect(read('')).toEqual([''])
  })

  it('test_a_name_is_cut_where_the_found_letters_begin_and_end', () => {
    expect(read('Krellia van der Krell', [0, 5])).toEqual(['[Krell]', 'ia van der Krell'])
    expect(read('Yolzi van der Krell', [14, 19])).toEqual(['Yolzi van der ', '[Krell]'])
    expect(read('Krellia van der Krell', [16, 21], [0, 5])).toEqual([
      ...['[Krell]', 'ia van der ', '[Krell]'],
    ])
  })

  it('test_ranges_that_touch_or_overlap_are_one_part_and_no_letter_is_lost', () => {
    expect(read('Zorvan', [0, 3], [3, 6])).toEqual(['[Zorvan]'])
    expect(read('Zorvan', [1, 4], [2, 5])).toEqual(['Z', '[orva]', 'n'])
    expect(read('Zorvan', [1, 5], [2, 3])).toEqual(['Z', '[orva]', 'n'])
  })

  it('test_a_range_outside_the_name_marks_only_what_is_in_it', () => {
    expect(read('Zorvan', [-4, 2], [4, 99])).toEqual(['[Zo]', 'rv', '[an]'])
    expect(read('Zorvan', [9, 12], [3, 3], [5, 2])).toEqual(['Zorvan'])
  })

  it.each([
    ['Krellia van der Krell', [[0, 5]]],
    [
      'Zorvan',
      [
        [1, 4],
        [2, 5],
        [-1, 1],
      ],
    ],
    ['Ñuñez', [[9, 12]]],
  ] as [string, [number, number][]][])('test_the_parts_spell_the_name: %s', (name, found) => {
    expect(
      foundParts(name, found)
        .map(({ text }) => text)
        .join('')
    ).toBe(name)
  })
})
