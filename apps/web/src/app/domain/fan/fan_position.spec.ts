import { generationAt, slotAt, stepFrom } from './fan_position'

describe('fan positions', () => {
  it('test_a_position_tells_its_generation_and_its_grandparent', () => {
    expect([1, 2, 3, 4, 7, 8, 128, 255].map(generationAt)).toEqual([0, 1, 1, 2, 2, 3, 7, 7])
    expect([1, 3, 4, 5, 6, 7, 8, 11, 128, 255].map(slotAt)).toEqual([
      ...[null, null, 1, 2, 3, 4, 1, 2, 1, 4],
    ])
  })

  it('test_steps_lead_to_known_relatives_only', () => {
    const known = new Set([1, 2, 3, 5, 6, 11])
    const step = (from: number, to: Parameters<typeof stepFrom>[1]) =>
      stepFrom(from, to, (position) => known.has(position))

    expect([step(1, 'child'), step(1, 'father'), step(1, 'mother')]).toEqual([null, 2, 3])
    expect([step(2, 'father'), step(2, 'mother'), step(2, 'out')]).toEqual([null, 5, 5])
    expect([step(5, 'next'), step(6, 'next'), step(5, 'previous')]).toEqual([6, 5, 6])
    expect([step(11, 'child'), step(11, 'next'), step(11, 'out')]).toEqual([5, null, null])
  })
})
