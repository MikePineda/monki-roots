import { nearestPersons } from './nearest_persons'

describe('nearestPersons', () => {
  it('test_the_nearest_come_first_and_nobody_out_of_reach_does', () => {
    expect(nearestPersons(Int32Array.of(2, 0, -1, 1, 1, 3), 4)).toEqual([1, 3, 4, 0])
    expect(nearestPersons(Int32Array.of(2, 0, -1, 1, 1, 3), 20)).toEqual([1, 3, 4, 0, 5])
    expect(nearestPersons(Int32Array.of(0), 0)).toEqual([])
  })
})
