import { EDGE, GAP, LEAST_LIT, RING, placeTour, type Box, type TourSpace } from './tour-place'

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1440, height: 900 }
/** What the bars of the frame keep of a phone. */
const BARS = { top: 76, foot: 76 }
const NONE = { top: 0, foot: 0 }

const box = (left: number, top: number, width: number, height: number): Box => ({
  ...{ left, top, width, height },
})
const right = (one: Box) => one.left + one.width
const bottom = (one: Box) => one.top + one.height
const cardBox = ({ card }: ReturnType<typeof placeTour>, wanted: TourSpace['card']) =>
  box(card.left, card.top, wanted.width, card.height)
const overlap = (a: Box, b: Box) =>
  a.left < right(b) && b.left < right(a) && a.top < bottom(b) && b.top < bottom(a)

describe('placeTour', () => {
  it.each([
    ['the album of a phone', PHONE, box(16, 180, 358, 330), BARS, 'below'],
    ['the bar at the foot', PHONE, box(0, 775, 390, 69), NONE, 'above'],
    ['the chip at the top', PHONE, box(16, 8, 120, 52), NONE, 'below'],
    ['the album of a desktop', DESKTOP, box(296, 200, 560, 520), NONE, 'right'],
    ['the rail', DESKTOP, box(10, 90, 244, 356), NONE, 'right'],
    ['the side panel', DESKTOP, box(1028, 200, 380, 660), NONE, 'left'],
  ])('test_the_card_stands_beside_the_piece_and_never_over_it: %s', (_, view, piece, clear, at) => {
    const card = { width: view === PHONE ? 358 : 440, height: 260 }
    const placed = placeTour({ view, piece, card, clear })
    const [lit, said] = [placed.lit!, cardBox(placed, card)]

    expect(said.height).toBe(card.height)
    expect(overlap(lit, said)).toBe(false)
    const sides = {
      below: said.top >= bottom(lit) + GAP,
      above: bottom(said) <= lit.top - GAP,
      right: said.left >= right(lit) + GAP,
      left: right(said) <= lit.left - GAP,
    }
    expect(sides[at as keyof typeof sides]).toBe(true)
  })

  it('test_the_ring_is_whole_also_round_a_piece_that_touches_the_edges', () => {
    const { lit } = placeTour({
      ...{ view: PHONE, piece: box(0, 775, 390, 69), clear: NONE },
      card: { width: 358, height: 260 },
    })

    expect(lit).toEqual(box(RING, 775, 390 - 2 * RING, 69 - RING))
  })

  it('test_what_a_bar_of_the_frame_covers_is_not_lit', () => {
    const { lit } = placeTour({
      ...{ view: PHONE, piece: box(16, -100, 358, 400), clear: BARS },
      card: { width: 358, height: 260 },
    })

    expect(lit!.top).toBe(BARS.top)
    expect(bottom(lit!)).toBe(300)
  })

  it('test_a_piece_too_tall_for_both_is_lit_as_far_as_the_card_leaves_it', () => {
    const card = { width: 328, height: 380 }
    const view = { width: 360, height: 740 }
    const placed = placeTour({ view, piece: box(16, 80, 328, 900), clear: BARS, card })

    expect(placed.lit!.top).toBe(80)
    expect(placed.lit!.height).toBeGreaterThanOrEqual(LEAST_LIT)
    expect(placed.card.height).toBe(380)
    expect(placed.card.top).toBe(bottom(placed.lit!) + GAP)
    expect(placed.card.top + placed.card.height).toBe(view.height - EDGE)
  })

  it('test_on_a_phone_turned_sideways_the_card_goes_to_the_side', () => {
    const card = { width: 358, height: 260 }
    const view = { width: 844, height: 390 }
    const placed = placeTour({ view, piece: box(142, 80, 560, 330), clear: BARS, card })

    expect(overlap(placed.lit!, cardBox(placed, card))).toBe(false)
    expect(placed.card.height).toBe(260)
    expect(placed.lit!.width).toBeGreaterThan(250)
  })

  it('test_a_low_bar_stays_whole_on_a_phone_turned_sideways_and_the_card_scrolls_a_little', () => {
    const card = { width: 358, height: 304 }
    const view = { width: 844, height: 390 }
    const placed = placeTour({ view, piece: box(0, 320, 844, 70), clear: NONE, card })

    expect(placed.lit!.width).toBe(844 - 2 * RING)
    expect(placed.card.height).toBe(320 - GAP - EDGE)
    expect(overlap(placed.lit!, cardBox(placed, card))).toBe(false)
  })

  it('test_a_small_piece_is_never_cut_and_the_card_gives_way_and_scrolls', () => {
    const view = { width: 360, height: 740 }
    const piece = box(0, 630, 360, 110)
    const placed = placeTour({ view, piece, clear: NONE, card: { width: 328, height: 700 } })

    expect(placed.lit!.top).toBe(630)
    expect(placed.card.top).toBe(EDGE)
    expect(placed.card.height).toBe(630 - GAP - EDGE)
  })

  it.each([
    ['nothing there', null],
    ['far below the window', box(16, 2000, 358, 300)],
    ['a sliver under the top line', box(16, -290, 358, 370)],
    ['without a size', box(16, 200, 0, 0)],
  ])('test_nothing_is_lit_when_there_is_nothing_to_point_at: %s', (_, piece) => {
    const card = { width: 358, height: 260 }
    const placed = placeTour({ view: PHONE, piece, clear: BARS, card })

    expect(placed.lit).toBeNull()
    expect(placed.card).toEqual({ left: 16, top: 292, height: 260 })
  })

  it('test_the_card_stays_clear_of_the_notch_and_of_the_home_bar_of_a_phone', () => {
    const view = { ...PHONE, safeTop: 47, safeFoot: 34 }
    const card = { width: 358, height: 2000 }
    const above = placeTour({ view, piece: box(0, 741, 390, 103), clear: NONE, card })
    const alone = placeTour({ view, piece: null, clear: NONE, card })

    expect(above.card.top).toBe(47 + EDGE)
    expect(alone.card.top).toBe(47 + EDGE)
    expect(alone.card.height).toBe(844 - 47 - 34 - 2 * EDGE)
  })

  it('test_the_card_never_leaves_the_window_whatever_its_size_and_the_place_of_the_piece', () => {
    for (const view of [PHONE, DESKTOP, { width: 844, height: 390 }, { width: 360, height: 640 }]) {
      for (const height of [200, 400, 900]) {
        const card = { width: Math.min(358, view.width - 2 * EDGE), height }
        for (let left = -40; left < view.width; left += 60) {
          for (let top = -200; top < view.height + 100; top += 60) {
            for (const [width, tall] of [
              [60, 48],
              [350, 300],
              [1000, 60],
            ]) {
              const piece = box(left, top, width, tall)
              const placed = placeTour({ view, piece, clear: NONE, card })
              const said = cardBox(placed, card)
              expect(said.left).toBeGreaterThanOrEqual(EDGE)
              expect(said.top).toBeGreaterThanOrEqual(EDGE)
              expect(right(said)).toBeLessThanOrEqual(view.width - EDGE)
              expect(bottom(said)).toBeLessThanOrEqual(view.height - EDGE)
              expect(said.height).toBeGreaterThan(0)
              if (placed.lit) expect(overlap(placed.lit, said)).toBe(false)
            }
          }
        }
      }
    }
  })
})
