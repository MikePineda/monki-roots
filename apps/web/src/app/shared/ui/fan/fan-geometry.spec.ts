import {
  FAN_SIZE,
  arcAt,
  baselinePath,
  fittingText,
  gapPath,
  middleOf,
  sectorPath,
} from './fan-geometry'

describe('fan geometry', () => {
  it('test_the_father_is_above_and_the_mother_below', () => {
    expect(middleOf(2).y).toBeLessThan(FAN_SIZE / 2)
    expect(middleOf(3).y).toBeGreaterThan(FAN_SIZE / 2)
    // The four grandparents go clockwise from the left.
    const [first, second, third, fourth] = [4, 5, 6, 7].map(middleOf)
    expect(first.x).toBeLessThan(second.x)
    expect(third.x).toBeGreaterThan(fourth.x)
  })

  it('test_a_generation_goes_all_the_way_round', () => {
    for (const generation of [1, 4, 7]) {
      const first = 2 ** generation
      const arcs = Array.from({ length: first }, (_, at) => arcAt(first + at))

      for (const [at, arc] of arcs.slice(1).entries()) expect(arc.start).toBeCloseTo(arcs[at].end)
      expect(arcs.at(-1)!.end - arcs[0].start).toBeCloseTo(2 * Math.PI)
    }
  })

  it('test_nothing_is_drawn_outside_the_square', () => {
    for (let position = 128; position < 256; position++) {
      const numbers = sectorPath(arcAt(position))
        .match(/-?[\d.]+/g)!
        .map(Number)
      expect(Math.min(...numbers)).toBeGreaterThanOrEqual(0)
      expect(Math.max(...numbers)).toBeLessThanOrEqual(FAN_SIZE)
    }
  })

  it('test_text_in_the_lower_half_is_not_upside_down', () => {
    const startsAt = (position: number) =>
      Number(/^M([\d.]+)/.exec(baselinePath(arcAt(position)))![1])
    const endsAt = (position: number) =>
      Number(/([\d.]+) [\d.]+$/.exec(baselinePath(arcAt(position)))![1])

    for (const position of [2, 3, 4, 5, 6, 7]) {
      expect(startsAt(position), String(position)).toBeLessThan(endsAt(position))
    }
  })

  it('test_a_text_that_does_not_fit_gives_way_to_a_shorter_one', () => {
    expect(fittingText(arcAt(4), ['Quimbo', 'Q.'])).toBe('Quimbo')
    expect(fittingText(arcAt(4), ['Quimbo Tavrik Ombrax', 'Q.'])).toBe('Q.')
    expect(fittingText(arcAt(16), ['XVIII'])).toBe('XVIII')
    expect(fittingText(arcAt(16), ['XVIII a. C.'])).toBeNull()
    expect(fittingText(arcAt(64), ['MX'])).toBeNull()
  })

  it('test_a_gap_closes_only_where_nobody_else_draws_its_side', () => {
    expect(gapPath(arcAt(9), true).match(/L/g)).toHaveLength(2)
    expect(gapPath(arcAt(9), false).match(/L/g)).toHaveLength(1)
  })
})
