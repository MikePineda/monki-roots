import { fromScale, toScale } from './year_scale'

describe('the scale of years', () => {
  it('test_the_year_after_1_bce_is_1', () => {
    expect([-2, -1, 1, 2].map(toScale)).toEqual([-1, 0, 1, 2])
    expect([-1, 0, 1, 2].map(fromScale)).toEqual([-2, -1, 1, 2])
  })
})
