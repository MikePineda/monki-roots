import { drawnFamily, fullFamily } from '../../../../testing/drawn-family'
import { anchoredWindow, anchorOf, edgesNear, placesNear } from './family-tree-growth'
import { treeLayout } from './family-tree-layout'
import { placed } from './family-tree-sight'

const STAGE = { width: 400, height: 600, top: 0 }

/** Every place of three generations, each of the last with more above. */
const frontier = drawnFamily([
  ...Array.from({ length: 15 }, (_, at) => `${at + 1}`),
  ...Array.from({ length: 8 }, (_, at) => `${at + 8}+`),
])

describe('where the family tree grows', () => {
  const layout = treeLayout({ ...frontier, start: 3 }, 1)
  const zoom = 100
  /** The window with the foot of that place at a point of the stage. */
  const windowWith = (id: string, x: number, y: number, at = zoom) => {
    const foot = placed(layout, layout.byId.get(id)!, at)
    return { zoom: at, x: x - foot.x, y: y - foot.y }
  }

  it('test_a_note_opens_from_half_a_screen_away_and_no_farther', () => {
    // 300 pixels over the top is half of the 600.
    expect(edgesNear(layout, windowWith('11+', 200, -299), STAGE)).toContain('11+')
    expect(edgesNear(layout, windowWith('11+', 200, -301), STAGE)).not.toContain('11+')
    expect(edgesNear(layout, windowWith('11+', -199, 300), STAGE)).toContain('11+')
    expect(edgesNear(layout, windowWith('11+', -201, 300), STAGE)).not.toContain('11+')
    expect(edgesNear(layout, windowWith('11+', 200, -9000), STAGE, true)).toHaveLength(8)
  })

  it('test_among_dots_without_lines_nothing_opens_until_somebody_comes_nearer', () => {
    // The room of the last generation is half of a card.
    expect(layout.rows.get(4)!.room).toBe(0.5)
    expect(edgesNear(layout, windowWith('11+', 200, 300, 5), STAGE)).toHaveLength(8)
    expect(edgesNear(layout, windowWith('11+', 200, 300, 4.9), STAGE)).toEqual([])
    expect(edgesNear(layout, windowWith('11+', 200, 300, 4.9), STAGE, true)).toHaveLength(8)
  })

  it('test_the_nearest_to_the_middle_opens_first', () => {
    const [first, second] = edgesNear(layout, windowWith('9+', 200, 300), STAGE)

    expect(first).toBe('9+')
    expect(['8+', '10+']).toContain(second)
  })

  it('test_what_is_a_screen_away_is_kept_and_what_is_farther_can_fold', () => {
    expect(placesNear(layout, windowWith('11', 200, -599), STAGE)).toContain('11')
    expect(placesNear(layout, windowWith('11', 200, -601), STAGE)).not.toContain('11')
    // A note is nothing to keep.
    expect(placesNear(layout, windowWith('11', 200, 300), STAGE).join()).not.toContain('+')
  })

  it('test_a_finger_holds_whoever_is_under_it_before_the_keyboard_and_the_middle', () => {
    const window = windowWith('4', 200, 320)
    const foot = placed(layout, layout.byId.get('7')!, zoom)
    const finger = { x: window.x + foot.x + 3, y: window.y + foot.y - 3 }
    const held = (asks: Parameters<typeof anchorOf>[3]) =>
      anchorOf(layout, window, STAGE, asks).mark.id

    expect(held({ finger, cursor: '2' })).toBe('7')
    expect(held({ finger: null, cursor: '2' })).toBe('2')
    expect(held({ finger: null, cursor: null })).toBe('4')
    // A note too, while somebody is on it, and nobody from out of the stage.
    expect(held({ finger: null, cursor: '8+' })).toBe('8+')
    const away = windowWith('2', 200, 2000)
    expect(anchorOf(layout, away, STAGE, { finger: null, cursor: '1' }).mark.id).not.toBe('1')
  })

  it('test_the_one_who_stands_nearest_to_the_middle_is_held_and_not_the_tallest_card', () => {
    // The box of 5 reaches the middle, and the foot of a parent of theirs is nearer to it.
    const [child, parent] = ['5', '11'].map((id) => placed(layout, layout.byId.get(id)!, zoom))
    const feet = (child.y + parent.y) / 2
    const window = { zoom, x: STAGE.width / 2 - parent.x, y: STAGE.height / 2 - feet + 5 }
    expect(child.y - child.height).toBeLessThan(feet - 5)

    expect(anchorOf(layout, window, STAGE, { finger: null, cursor: null }).mark.id).toBe('11')
  })

  it.each(['1', '3', '8', '15'])('test_%s_stays_in_place_with_the_same_size', (id) => {
    const after = treeLayout({ ...fullFamily(9), start: 3 }, 1)
    const window = windowWith(id, 123.4, 321.7)
    const spot = layout.byId.get(id)!
    const next = anchoredWindow(layout, after, window, spot)
    const now = placed(after, after.byId.get(id)!, next.zoom)

    expect(next.x + now.x).toBeCloseTo(123.4, 0)
    expect(next.y + now.y).toBeCloseTo(321.7, 0)
    expect(after.rows.get(spot.row)!.room * next.zoom).toBeCloseTo(
      layout.rows.get(spot.row)!.room * window.zoom
    )
  })
})
