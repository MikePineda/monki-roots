import { RIM, skyRadii } from './sky_scale'

const gaps = (radii: Float64Array) =>
  Array.from(radii.subarray(1), (radius, at) => radius - radii[at])

describe('skyRadii', () => {
  it('test_no_generation_reaches_the_rim_however_deep_the_line', () => {
    for (const deepest of [1, 2, 3, 6, 7, 12, 40, 120, 600]) {
      const radii = skyRadii(deepest)

      expect(radii).toHaveLength(deepest + 1)
      expect(radii[0]).toBe(0)
      expect(radii[deepest]).toBeLessThan(RIM)
      // Every generation is farther than the one before.
      expect(Math.min(...gaps(radii))).toBeGreaterThan(0)
    }
  })

  it('test_the_first_six_generations_keep_a_third_of_the_way_in_the_deepest_sky', () => {
    const radii = skyRadii(120)

    expect(radii[6]).toBeGreaterThan(RIM / 3)
    // Evenly spaced: none of the six is squeezed for the others.
    const [first, ...others] = gaps(radii).slice(0, 6)
    for (const gap of others) expect(gap).toBeCloseTo(first, 10)
  })

  it('test_beyond_the_sixth_each_generation_takes_less_than_the_one_before', () => {
    const far = gaps(skyRadii(120)).slice(5)
    for (const [at, gap] of far.slice(1).entries()) expect(gap).toBeLessThan(far[at])
  })

  it('test_the_deepest_generation_uses_the_sky_that_is_there', () => {
    for (const deepest of [3, 6, 20, 120]) {
      expect(skyRadii(deepest)[deepest]).toBeGreaterThan(RIM * 0.9)
    }
    // Two parents alone stay near the pole.
    expect(skyRadii(1)[1]).toBeLessThan(RIM / 2)
  })
})
