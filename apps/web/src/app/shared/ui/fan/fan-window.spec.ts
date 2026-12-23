import { FAN_SIZE } from './fan-geometry'
import { MAX_SCALE, WHOLE_FAN, moved, showing, zoomed } from './fan-window'

describe('fan window', () => {
  it('test_the_point_under_the_fingers_stays_there', () => {
    const point = { x: 100, y: 250 }
    const window = zoomed(WHOLE_FAN, 2, point)

    expect(point.x * window.scale + window.x).toBeCloseTo(100)
    expect(zoomed(window, 0.5, point)).toEqual(WHOLE_FAN)
  })

  it('test_the_scale_and_the_drawing_have_limits', () => {
    const near = zoomed(WHOLE_FAN, 100, { x: 0, y: 0 })

    expect(near.scale).toBe(MAX_SCALE)
    expect(moved(near, { x: 500, y: 500 })).toEqual({ scale: MAX_SCALE, x: 0, y: 0 })
    expect(moved(near, { x: -9999, y: 0 }).x).toBe(FAN_SIZE * (1 - MAX_SCALE))
    expect(moved(WHOLE_FAN, { x: 40, y: 40 })).toEqual(WHOLE_FAN)
  })

  it('test_a_place_out_of_sight_is_brought_to_the_middle', () => {
    const corner = zoomed(WHOLE_FAN, 3, { x: 0, y: 0 })
    const shown = showing(corner, { x: 200, y: 200 })

    expect(200 * 3 + shown.x).toBeCloseTo(FAN_SIZE / 2)
    expect(showing(corner, { x: 60, y: 60 })).toBe(corner)
    expect(showing(WHOLE_FAN, { x: 5, y: 5 })).toBe(WHOLE_FAN)
  })
})
