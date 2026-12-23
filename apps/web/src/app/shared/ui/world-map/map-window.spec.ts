import { MAX_SCALE, framed, moved, onScreen, wholeScale, wholeWorld, zoomed } from './map-window'

const stage = { width: 390, height: 320 }
const world = { width: 8000, height: 4160 }

describe('the window of a map', () => {
  it('test_the_whole_world_fits_from_side_to_side', () => {
    const { scale, x, y } = wholeWorld(stage, world)

    expect(scale).toBeCloseTo(390 / 8000)
    expect(x).toBeCloseTo(0)
    expect(y).toBeCloseTo((320 - 4160 * scale) / 2)
  })

  it('test_a_frame_has_every_box_inside', () => {
    const boxes = [
      [3900, 760, 4160, 990],
      [1500, 1200, 2100, 1600],
    ] as const
    const window = framed(boxes, stage, world)

    expect(window.scale).toBeGreaterThan(wholeScale(stage, world))
    for (const [left, top, right, bottom] of boxes) {
      const [start, end] = [onScreen(window, [left, top]), onScreen(window, [right, bottom])]
      expect(Math.min(start.x, start.y)).toBeGreaterThanOrEqual(0)
      expect(end.x).toBeLessThanOrEqual(stage.width)
      expect(end.y).toBeLessThanOrEqual(stage.height)
    }
    expect(framed([], stage, world)).toEqual(wholeWorld(stage, world))
  })

  it('test_one_tiny_country_is_framed_with_its_neighbours', () => {
    const { scale } = framed([[4254, 999, 4254, 999]], stage, world)

    expect(scale).toBeLessThan(MAX_SCALE)
    expect(scale * 700).toBeLessThanOrEqual(stage.height)
  })

  it('test_a_pinch_keeps_the_point_under_the_fingers_and_the_world_on_the_screen', () => {
    const around = { x: 200, y: 150 }
    const near = framed([[3900, 760, 4160, 990]], stage, world)
    const closer = zoomed(near, 1.5, around, stage, world)
    const at = ({ scale, x, y }: typeof near) => [(200 - x) / scale, (150 - y) / scale]

    expect(at(closer)[0]).toBeCloseTo(at(near)[0])
    expect(at(closer)[1]).toBeCloseTo(at(near)[1])
    expect(zoomed(near, 1000, around, stage, world).scale).toBe(MAX_SCALE)
    expect(zoomed(near, 0, around, stage, world)).toEqual(wholeWorld(stage, world))
    expect(moved(near, { x: 1e6, y: 1e6 }, stage, world)).toMatchObject({ x: 0, y: 0 })
  })
})
