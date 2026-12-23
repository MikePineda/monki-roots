import { placedNames, ringsWithRoom, starAt, starRadius, type StarSky } from './star-marks'
import { MAX_SCALE, onScreen, wholeSky, zoomed } from './star-window'

const STAGE = { width: 390, height: 390 }
const skyOf = (x: number[], y: number[], magnitudes: number[]): StarSky => ({
  ...{ x, y, magnitudes, hangsFrom: x.map((_, star) => star - 1) },
  ...{ isHollow: x.map(() => 0), isDouble: x.map(() => 0), radii: [0, 0.5, 0.95], boundaries: [] },
})

describe('the marks of the star chart', () => {
  it('test_a_tap_takes_the_closest_star_within_reach_of_a_finger', () => {
    const sky = skyOf([0, 0.5, 0.56], [0, 0, 0], [1, 1, 1])
    const window = wholeSky(STAGE)
    const at = (star: number, by = 0) => {
      const { x, y } = onScreen(window, { x: sky.x[star], y: sky.y[star] }, STAGE)
      return starAt(sky, { x: x + by, y }, window, STAGE)
    }

    expect([at(0), at(1), at(2)]).toEqual([0, 1, 2])
    expect(at(1, 4)).toBe(1)
    expect(at(1, 7)).toBe(2)
    expect(starAt(sky, { x: 195, y: 330 }, window, STAGE)).toBeNull()
  })

  it('test_a_bright_star_is_easier_to_take_than_the_dust_around_it', () => {
    const sky = skyOf([0, 0.5, 0.55], [0, 0, 0], [1, 1, 5])
    const window = wholeSky(STAGE)
    const { x, y } = onScreen(window, { x: 0.527, y: 0 }, STAGE)
    expect(starAt(sky, { x, y }, window, STAGE)).toBe(1)
  })

  it('test_neighbours_under_a_pixel_apart_can_be_taken_after_enlarging', () => {
    const count = 35_000
    const angles = Array.from({ length: count }, (_, at) => (at / count) * 2 * Math.PI * 25)
    const rings = angles.map((_, at) => 0.4 + 0.02 * Math.floor((at / count) * 25))
    const sky = skyOf(
      angles.map((angle, at) => Math.cos(angle) * rings[at]),
      angles.map((angle, at) => Math.sin(angle) * rings[at]),
      angles.map(() => 5)
    )
    for (const star of [0, 777, 20_000, 34_999]) {
      const whole = onScreen(wholeSky(STAGE), { x: sky.x[star], y: sky.y[star] }, STAGE)
      const window = zoomed(wholeSky(STAGE), MAX_SCALE, whole, STAGE)
      expect(starAt(sky, whole, window, STAGE)).toBe(star)
    }
  })

  it('test_stars_grow_less_than_the_sky_and_keep_their_order', () => {
    for (const scale of [1, 8, MAX_SCALE]) {
      const sizes = [1, 2, 3, 4, 5].map((magnitude) => starRadius(magnitude, scale))
      expect(sizes).toEqual([...sizes].sort((a, b) => b - a))
    }
    expect(starRadius(1, MAX_SCALE)).toBeLessThan(20)
  })

  it('test_the_rings_that_are_named_have_room_and_round_numbers', () => {
    // The first ones evenly, the rest closer and closer.
    const radii = [0]
    for (let n = 1; n <= 120; n++) radii.push(radii[n - 1] + (n <= 6 ? 1 : (6 / n) ** 1.5))
    const whole = radii.at(-1)!
    const rings = (pixels: number, room: number) =>
      ringsWithRoom(
        radii.map((radius) => radius / whole),
        pixels,
        room
      )

    expect(rings(180, 20)).toEqual([2, 4, 6, 10, 20, 40, 100])
    expect(rings(10_000, 20).slice(0, 8)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(rings(180, 1000)).toEqual([])
    expect(ringsWithRoom([0], 180, 20)).toEqual([])
  })

  it('test_the_names_of_constellations_never_touch_and_the_larger_ones_come_first', () => {
    const name = (text: string, x: number, stars: number) => ({ lines: [text], x, y: 0, stars })
    const names = [name('small', 0.1, 3), name('large', 0, 90), name('far', -0.7, 5)]
    const placed = (window = wholeSky(STAGE)) =>
      placedNames(names, window, STAGE, () => ({ width: 60, height: 20 })).map(
        ({ lines }) => lines[0]
      )

    expect(placed()).toEqual(['large', 'far'])
    // Nor what is already written.
    const middle = { left: 180, top: 190, right: 210, bottom: 200 }
    const size = () => ({ width: 60, height: 20 })
    expect(placedNames(names, wholeSky(STAGE), STAGE, size, [middle])[0].lines).toEqual(['far'])
    const edge = placedNames([name('edge', 0.95, 1)], wholeSky(STAGE), STAGE, () => ({
      ...{ width: 60, height: 20 },
    }))
    expect(edge[0].x).toBe(360)
    // Closer, there is room for the small one; the far one is out of the stage.
    expect(placed(zoomed(wholeSky(STAGE), 6, { x: 195, y: 195 }, STAGE))).toEqual([
      'large',
      'small',
    ])
  })
})
