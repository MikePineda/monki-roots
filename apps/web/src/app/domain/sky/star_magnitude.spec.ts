import { MAGNITUDES, starMagnitude } from './star_magnitude'

describe('starMagnitude', () => {
  it('test_the_nearer_an_ancestor_the_brighter_the_star', () => {
    const magnitudes = Array.from({ length: 121 }, (_, generation) => starMagnitude(generation))

    expect(magnitudes).toEqual([...magnitudes].sort((a, b) => a - b))
    // Like in the sky, 1 is the brightest, and there are few classes.
    expect([...new Set(magnitudes)]).toEqual([...MAGNITUDES])
    expect(magnitudes.slice(0, 3)).toEqual([1, 1, 1])
    expect(magnitudes[3]).toBe(2)
    expect(magnitudes[120]).toBe(5)
  })
})
