import { test } from '@japa/runner'
import { correctionCentury } from '#domain/place_corrections/correction_century'

test.group('Century of a correction', () => {
  test('test_the_century_of_{0}_is_{1}')
    .with([
      [400, 5],
      [499, 5],
      [500, 6],
      [399, 4],
      [100, 2],
      [99, 1],
      [1, 1],
      [0, 1],
      [-1, 0],
      [-100, 0],
      [-101, -1],
      [-200, -1],
      [-201, -2],
      [1999, 20],
      [2000, 21],
    ] as const)
    .run(({ assert }, [year, century]) => {
      assert.isTrue(Object.is(correctionCentury(year), century))
    })
})
