import { drawnFamily, fullFamily, treeMark } from '../../../../testing/drawn-family'
import { treeLayout } from './family-tree-layout'
import { placed } from './family-tree-sight'
import {
  approached,
  centredOn,
  isReadable,
  keptIn,
  moved,
  namingZoom,
  openingWindow,
  showing,
  wholeWindow,
  zoomedAround,
  zoomLimits,
} from './family-tree-window'

const PHONE = { width: 390, height: 560, top: 0 }
const STAGES = [
  PHONE,
  { width: 360, height: 420, top: 0 },
  { width: 844, height: 390, top: 56 },
  { width: 1440, height: 900, top: 56 },
]

describe('the window over the family tree', () => {
  it.each(STAGES)('test_the_whole_tree_fits_on_the_stage: %o', (stage) => {
    for (const drawing of [fullFamily(4), fullFamily(12)]) {
      const layout = treeLayout(drawing, 1)
      const { zoom, x, y } = wholeWindow(layout, stage)
      const { left, right, top, bottom } = layout.box
      expect(x + left * zoom).toBeGreaterThanOrEqual(9)
      expect(x + right * zoom).toBeLessThanOrEqual(stage.width - 9)
      expect(y + top * zoom).toBeGreaterThanOrEqual(stage.top + 9)
      expect(y + bottom * zoom).toBeLessThanOrEqual(stage.height - 9)
    }
  })

  it.each(STAGES)('test_it_opens_on_the_focus_and_the_parents_with_their_names: %o', (stage) => {
    for (const drawing of [fullFamily(6), fullFamily(12), withPartner()]) {
      const layout = treeLayout(drawing, 1)
      const window = openingWindow(layout, stage)
      const focus = placed(layout, layout.spots[0], window.zoom)
      expect(focus.size).toBe('full')
      expect(window.x - focus.width / 2).toBeGreaterThanOrEqual(0)
      expect(window.x + focus.width / 2).toBeLessThanOrEqual(stage.width)
      expect(window.y).toBeLessThanOrEqual(stage.height)
      for (const id of ['2', '3']) {
        const parent = placed(layout, layout.byId.get(id)!, window.zoom)
        expect(['small', 'full']).toContain(parent.size)
        expect(window.x + parent.x - parent.width / 2).toBeGreaterThanOrEqual(-1)
        expect(window.x + parent.x + parent.width / 2).toBeLessThanOrEqual(stage.width + 1)
      }
    }
  })

  it('test_the_opening_does_not_depend_on_how_many_generations_there_are', () => {
    const at = (generations: number) => openingWindow(treeLayout(fullFamily(generations), 1), PHONE)

    expect(at(12)).toEqual(at(4))
  })

  it('test_anybody_can_be_read_by_coming_nearer', () => {
    const layout = treeLayout(fullFamily(12), 1)
    const { most, least } = zoomLimits(layout, PHONE)
    const far = layout.spots.at(-1)!
    const zoom = namingZoom(layout, far)

    expect(isReadable(layout, far, zoom)).toBe(true)
    expect(isReadable(layout, far, openingWindow(layout, PHONE).zoom)).toBe(false)
    // And up to the whole card.
    expect(placed(layout, far, most).size).toBe('full')
    expect(least).toBeLessThanOrEqual(wholeWindow(layout, PHONE).zoom)
  })

  it('test_what_is_under_the_fingers_stays_there', () => {
    const window = { zoom: 100, x: 200, y: 400 }
    const at = { x: 90, y: 130 }
    const near = zoomedAround(at, window, 250)
    const under = ({ zoom, x, y }: typeof window) => [(at.x - x) / zoom, (at.y - y) / zoom]

    expect(near.zoom).toBe(250)
    for (const [axis, value] of under(near).entries()) {
      expect(value).toBeCloseTo(under(window)[axis])
    }
  })

  it('test_some_of_the_drawing_always_stays_on_the_stage', () => {
    const { box } = treeLayout(fullFamily(3), 1)
    for (const by of [-1e6, 1e6]) {
      const { x, y, zoom } = keptIn(moved({ zoom: 100, x: 0, y: 0 }, { x: by, y: by }), box, PHONE)
      expect(x + box.right * zoom).toBeGreaterThan(100)
      expect(x + box.left * zoom).toBeLessThan(290)
      expect(y + box.bottom * zoom).toBeGreaterThan(100)
      expect(y + box.top * zoom).toBeLessThan(460)
    }
  })

  it('test_showing_moves_no_more_than_needed_and_not_under_the_controls', () => {
    const stage = { width: 390, height: 560, top: 56 }
    const window = { zoom: 100, x: 200, y: 400 }
    const seen = { left: -50, right: 50, top: -100, bottom: 0 }
    expect(showing(window, seen, stage)).toEqual(window)

    const above = showing(window, { ...seen, top: -500, bottom: -400 }, stage)
    expect(above.x).toBe(200)
    expect(above.y - 500).toBe(56 + 10)
  })

  it('test_somebody_is_brought_to_a_point_of_the_stage', () => {
    const layout = treeLayout(fullFamily(5), 1)
    const spot = layout.byId.get('40')!
    const { x, y, zoom } = centredOn(layout, spot, 700, { x: 100, y: 300 })
    const card = placed(layout, spot, zoom)

    expect([x + card.x, y + card.y].map(Math.round)).toEqual([100, 300])
  })

  it('test_coming_nearer_goes_from_one_window_to_the_other_around_one_point', () => {
    const [from, to] = [
      { zoom: 90, x: 200, y: 400 },
      { zoom: 9000, x: -7000, y: 21_000 },
    ]
    expect(approached(from, to, 0)).toEqual(from)
    const end = approached(from, to, 1)
    for (const key of ['zoom', 'x', 'y'] as const) expect(end[key]).toBeCloseTo(to[key], 3)
    // The point that both windows have at the same place of the stage.
    const still = (to.x - from.x) / (from.zoom - to.zoom)
    const half = approached(from, to, 0.3)
    expect(still * half.zoom + half.x).toBeCloseTo(still * from.zoom + from.x)
    // Only moved.
    expect(approached(from, { ...from, x: 300 }, 1)).toEqual({ ...from, x: 300 })
  })
})

function withPartner() {
  return { ...drawnFamily(['1', '2', '3', '4', '5', '6', '7']), partners: [treeMark('p1')] }
}
