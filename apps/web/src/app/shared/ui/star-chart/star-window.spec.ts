import {
  centredOn,
  MAX_SCALE,
  moved,
  onScreen,
  rimRadius,
  wholeSky,
  zoomed,
  type StarWindow,
} from './star-window'

const STAGE = { width: 390, height: 390 }

describe('the window of the star chart', () => {
  it('test_the_whole_sky_is_in_the_middle_and_cannot_be_moved', () => {
    const whole = wholeSky(STAGE)

    expect(whole).toEqual({ scale: 1, x: 195, y: 195 })
    expect(rimRadius(STAGE, 1)).toBeLessThan(195)
    expect(moved(whole, { x: 80, y: -30 }, STAGE)).toEqual(whole)
    expect(zoomed(whole, 0.2, { x: 0, y: 0 }, STAGE)).toEqual(whole)
  })

  it('test_what_is_under_the_fingers_stays_there_while_it_grows', () => {
    const [fingers, window] = [{ x: 240, y: 150 }, wholeSky(STAGE)]
    const under = (window: StarWindow) => {
      const radius = rimRadius(STAGE, window.scale)
      return [(fingers.x - window.x) / radius, (fingers.y - window.y) / radius]
    }
    const next = zoomed(window, 3, fingers, STAGE)

    expect(next.scale).toBe(3)
    expect(under(next)[0]).toBeCloseTo(under(window)[0], 10)
    expect(under(next)[1]).toBeCloseTo(under(window)[1], 10)
  })

  it('test_the_sky_never_leaves_the_stage', () => {
    const large = zoomed(wholeSky(STAGE), 4, { x: 195, y: 195 }, STAGE)
    const pulled = moved(large, { x: 99_999, y: 0 }, STAGE)

    // The left end of the rim is where it is in the whole sky.
    expect(pulled.x - rimRadius(STAGE, 4)).toBeCloseTo(195 - rimRadius(STAGE, 1), 10)
    expect(zoomed(large, 1e6, { x: 10, y: 10 }, STAGE).scale).toBe(MAX_SCALE)
  })

  it('test_a_star_can_be_brought_to_the_middle', () => {
    const star = { x: 0.5, y: -0.2 }
    const { x, y } = onScreen(centredOn(star, 5, STAGE), star, STAGE)
    expect([x, y]).toEqual([195, 195])
  })
})
