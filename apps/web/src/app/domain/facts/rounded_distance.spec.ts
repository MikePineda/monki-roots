import { roundedDistance } from './rounded_distance'

describe('roundedDistance', () => {
  it.each([
    [0.2, 1],
    [7.4, 7],
    [123, 120],
    [8941.7, 8900],
  ])('test_a_distance_says_no_more_than_the_places_tell: %s', (kilometres, said) => {
    expect(roundedDistance(kilometres)).toBe(said)
  })
})
