import { glided } from './map-glide'

const STAGE = { width: 400, height: 300 }
const FAR = { scale: 0.1, x: 0, y: 0 }
const NEAR = { scale: 0.9, x: -500, y: -200 }
const middle = ({ scale, x, y }: typeof FAR) => [(200 - x) / scale, (150 - y) / scale]

describe('glided', () => {
  it('test_it_starts_and_ends_exactly_at_the_two_views', () => {
    expect(glided(FAR, NEAR, 0, STAGE)).toBe(FAR)
    expect(glided(FAR, NEAR, 1, STAGE)).toBe(NEAR)
    expect(glided(FAR, NEAR, 1.4, STAGE)).toBe(NEAR)
  })

  it('test_on_the_way_the_middle_and_the_scale_are_between_both_and_never_turn_back', () => {
    const views = [0, 0.2, 0.4, 0.6, 0.8, 1].map((at) => glided(FAR, NEAR, at, STAGE))
    const rises = (values: number[]) =>
      values.every((value, at) => at === 0 || value > values[at - 1])

    expect(rises(views.map(({ scale }) => scale))).toBe(true)
    const [from, to] = [middle(FAR)[0], middle(NEAR)[0]]
    const way = views.map((view) => (middle(view)[0] - from) / (to - from))
    expect(rises(way)).toBe(true)
    expect(way.at(-1)).toBeCloseTo(1)
  })
})
