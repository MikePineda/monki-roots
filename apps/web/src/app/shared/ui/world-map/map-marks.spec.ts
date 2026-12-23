import { frameBoxes, marked, movePath, tapped, type MapCountry } from './map-marks'

const country = (code: string, x: number, width?: number): MapCountry => ({
  code,
  point: [x, 100],
  ...(width && { path: 'M0 0l1 0 0 1z', box: [x - width / 2, 90, x + width / 2, 110] as const }),
})
const codes = (countries: MapCountry[]) => countries.map(({ code }) => code)

describe('the marks of a map', () => {
  it('test_a_giant_with_few_births_does_not_make_the_frame_a_continent', () => {
    const small = { code: 'AA', point: [100, 100], box: [0, 0, 200, 200], path: 'M0 0z' } as const
    const giant = {
      code: 'ZZ',
      point: [900, 100],
      box: [700, 0, 3400, 800],
      path: 'M0 0z',
    } as const

    expect(frameBoxes([small, giant])).toEqual([small.box, [900, 100, 900, 100]])
    // The first has the most births: it is seen whole.
    expect(frameBoxes([giant, small])).toEqual([giant.box, small.box])
  })

  it('test_a_country_without_a_polygon_gets_a_marker', () => {
    // A microstate inside a large country, and an island far away.
    const list = [country('IT', 500, 300), country('VA', 505), country('TK', 2000)]

    expect(codes(marked(list, 0.05))).toEqual(['IT', 'VA', 'TK'])
    expect(codes(marked(list, 1))).toEqual(['VA', 'TK'])
  })

  it('test_a_country_too_small_for_a_finger_gets_a_marker_until_it_is_enlarged', () => {
    const malta = [country('MT', 500, 60)]

    expect(codes(marked(malta, 0.3))).toEqual(['MT'])
    expect(codes(marked(malta, 0.5))).toEqual([])
  })

  it('test_a_visible_shape_gives_way_to_the_mark_of_a_larger_count', () => {
    const list = [country('BE', 500, 100), country('NL', 540, 100), country('LU', 520)]

    expect(codes(marked(list, 0.1))).toEqual(['BE', 'LU'])
  })

  it('test_a_tap_near_a_mark_means_it', () => {
    const window = { scale: 1, x: 0, y: 0 }
    const marks = [country('VA', 100), country('SM', 130)]

    expect(tapped({ x: 104, y: 100 }, 'IT', marks, window)).toBe('VA')
    expect(tapped({ x: 80, y: 100 }, 'IT', marks, window)).toBe('IT')
    expect(tapped({ x: 80, y: 100 }, null, marks, window)).toBe('VA')
    expect(tapped({ x: 300, y: 100 }, null, marks, window)).toBeNull()
  })

  it('test_there_and_back_are_two_curves', () => {
    expect(movePath([0, 0], [100, 0])).toBe('M0 0Q50 -22 100 0')
    expect(movePath([100, 0], [0, 0])).toBe('M100 0Q50 22 0 0')
  })
})
