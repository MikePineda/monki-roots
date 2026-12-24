import { isPlaceNumber, MOST_OPENINGS, placeOfSteps, stepsOf, withOpening } from './tree_opening'

describe('the places opened in the family tree', () => {
  it.each([
    ['', '1'],
    ['0', '2'],
    ['1', '3'],
    ['011', 'b'],
    ['0000', '10'],
  ])('test_a_place_is_the_number_of_its_steps: %s', (steps, place) => {
    expect(placeOfSteps(steps)).toBe(place)
    expect(stepsOf(place)).toBe(steps)
  })

  it('test_a_place_a_thousand_generations_up_is_still_exact', () => {
    const steps = '01'.repeat(499) + '1'
    const place = placeOfSteps(steps)

    expect(isPlaceNumber(place)).toBe(true)
    expect(stepsOf(place)).toBe(steps)
  })

  it.each([undefined, null, 7, '', '0', '0x1', '-1', '1.5', 'g', 'A', '1'.repeat(257), ['1']])(
    'test_anything_else_is_no_place: %s',
    (value) => {
      expect(isPlaceNumber(value)).toBe(false)
    }
  )

  it('test_a_step_farther_along_a_line_takes_the_place_of_the_one_before', () => {
    const [near, far, other] = ['000', '0001011', '0010'].map(placeOfSteps)

    expect(withOpening([near, other], far)).toEqual([other, far])
    // Another line from the same branch stays.
    expect(withOpening([far], other)).toEqual([far, other])
  })

  it('test_opening_one_more_closes_the_oldest', () => {
    const open = Array.from({ length: MOST_OPENINGS }, (_, at) => (at + 16).toString(16))

    expect(withOpening(open, 'ff')).toEqual([...open.slice(1), 'ff'])
    // The same one twice is open once, as the newest.
    expect(withOpening(['10', '11'], '10')).toEqual(['11', '10'])
  })
})
