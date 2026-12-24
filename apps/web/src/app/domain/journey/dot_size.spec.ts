import { dotSize } from './dot_size'

it('test_a_dot_has_three_sizes', () => {
  expect([1, 2, 9, 10, 900].map(dotSize)).toEqual([1, 2, 2, 3, 3])
})
