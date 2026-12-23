import { lifeAxis } from './life_axis'
import { lifeBlocks } from './life_blocks'

/** `count` persons from the viewer back, a generation every `gap` years. */
const line = (count: number, gap: number, life = 60) =>
  Array.from({ length: count }, (_, generation) => {
    const born = 1990 - generation * gap
    return {
      generation,
      life: {
        from: { year: born > 0 ? born : born - 1, isEstimate: false },
        to: { year: born + life > 0 ? born + life : born + life - 1, isEstimate: false },
      },
    }
  })
const ends = (blocks: { generation: number }[][]) =>
  blocks.map((block) => [block[0].generation, block.at(-1)!.generation])

describe('the blocks of a line', () => {
  it('test_a_block_has_twelve_generations_and_a_short_rest_joins_the_last_one', () => {
    expect(ends(lifeBlocks(line(29, 25), 2026))).toEqual([
      [0, 12],
      [13, 24],
      [25, 28],
    ])
    expect(ends(lifeBlocks(line(28, 25), 2026))).toEqual([
      [0, 12],
      [13, 27],
    ])
    expect(ends(lifeBlocks(line(3, 25), 2026))).toEqual([[0, 2]])
    expect(lifeBlocks([], 2026)).toEqual([])
  })

  it('test_a_life_is_never_narrower_than_a_readable_minimum', () => {
    const chart = 360 - 66 // The margins of the page and of the frame.
    for (const gap of [15, 25, 33, 40, 55, 90]) {
      for (const block of lifeBlocks(line(150, gap), 2026)) {
        const { at } = lifeAxis(
          block.map(({ life }) => life),
          2026
        )!
        const { year } = block[0].life.from
        const next = year < 0 && year + 40 >= 0 ? year + 41 : year + 40
        expect((at(next)! - at(year)!) * chart).toBeGreaterThanOrEqual(24)
      }
    }
  })

  it('test_a_gap_in_the_dates_cuts_a_block_short', () => {
    const persons = line(8, 25)
    persons[7].life.from.year = 900
    persons[7].life.to.year = 960

    expect(ends(lifeBlocks(persons, 2026))).toEqual([
      [0, 6],
      [7, 7],
    ])
  })

  it('test_persons_without_years_stay_in_their_generations', () => {
    const persons = line(26, 25).map((person) =>
      person.generation > 12 ? { ...person, life: null } : person
    )

    expect(ends(lifeBlocks(persons, 2026))).toEqual([
      [0, 12],
      [13, 25],
    ])
  })
})
