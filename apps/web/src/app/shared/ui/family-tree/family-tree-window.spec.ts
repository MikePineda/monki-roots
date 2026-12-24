import { deepFamily, drawnFamily, fullFamily } from '../../../../testing/drawn-family'
import { treeLayout } from './family-tree-layout'
import {
  leafWithParents,
  keptIn,
  resting,
  scaleOf,
  showing,
  smallestLeaf,
  treeFit,
  zoomedAround,
} from './family-tree-window'

const PHONE = { width: 390, height: 580 }
const DESK = { width: 1200, height: 540 }

describe('the window over the family tree', () => {
  it.each([
    ['a phone', PHONE, 2],
    ['a phone', PHONE, 4],
    ['a phone', PHONE, 7],
    ['a desk', DESK, 4],
    ['a desk', DESK, 7],
  ])('test_the_whole_tree_fits_%s_%o_%d', (_name, stage, generations) => {
    const drawing = fullFamily(generations)
    const fit = treeFit(drawing, stage, 1)
    const layout = treeLayout(drawing, scaleOf(fit.leaf, fit, stage, 1))
    const { x, y } = resting(fit.leaf, layout, stage)

    expect(fit.isWhole).toBe(true)
    expect(x + layout.box.left).toBeGreaterThanOrEqual(0)
    expect(x + layout.box.right).toBeLessThanOrEqual(stage.width)
    expect(y + layout.box.top).toBeGreaterThanOrEqual(0)
    expect(y + layout.box.bottom).toBeLessThanOrEqual(stage.height)
  })

  it('test_a_wide_stage_has_room_between_the_branches_and_near_cards_do_not_drift_apart', () => {
    const drawing = fullFamily(4)
    const fit = treeFit(drawing, DESK, 1)
    const { box } = treeLayout(drawing, scaleOf(fit.leaf, fit, DESK, 1))

    expect(box.right - box.left).toBeGreaterThan(DESK.width / 2)
    expect(scaleOf(164, fit, DESK, 1).spread).toBeLessThan(1.1)
    expect(treeFit(drawing, PHONE, 1).spread).toBeLessThan(1.1)
  })

  it('test_a_wide_stage_has_names_for_three_of_four_generations', () => {
    const stage = { width: 1216, height: 480 }
    const drawing = fullFamily(4)
    const fit = treeFit(drawing, stage, 1)
    const { marks } = treeLayout(drawing, scaleOf(fit.leaf, fit, stage, 1))

    expect(new Set(marks.slice(1, 15).map(({ size }) => size))).toEqual(new Set(['small']))
    expect(marks[15].size).toBe('mini')
  })

  it('test_the_nearest_have_names_before_the_farthest_have_large_portraits', () => {
    for (const stage of [PHONE, DESK]) {
      const drawing = fullFamily(4)
      const fit = treeFit(drawing, stage, 1)
      const { marks } = treeLayout(drawing, scaleOf(fit.leaf, fit, stage, 1))
      expect(marks.slice(1, 3).map(({ size }) => size)).not.toContain('mini')
    }
  })

  it('test_on_a_wide_stage_the_nearest_of_seven_generations_have_a_name', () => {
    const stage = { width: 1216, height: 480 }
    const drawing = fullFamily(7)
    const fit = treeFit(drawing, stage, 1)
    const { marks, box } = treeLayout(drawing, scaleOf(fit.leaf, fit, stage, 1))

    expect(marks.slice(1, 3).map(({ size }) => size)).not.toContain('mini')
    expect(box.right - box.left).toBeLessThanOrEqual(stage.width)
    expect(box.bottom - box.top).toBeLessThanOrEqual(stage.height)
  })

  it.each([
    ['360 px', { width: 360, height: 480 }],
    ['a phone', PHONE],
    ['a desk', DESK],
  ])('test_seven_generations_never_touch_and_those_nearest_have_a_name: %s', (_name, stage) => {
    const drawing = fullFamily(7)
    const fit = treeFit(drawing, stage, 1)
    const { marks, top, hidden, box } = treeLayout(drawing, scaleOf(fit.leaf, fit, stage, 1))
    const row = marks.filter((one) => one.row === top).sort((a, b) => a.x - b.x)

    for (const [at, one] of row.slice(1).entries()) {
      expect(one.x - one.width / 2 - row[at].x - row[at].width / 2).toBeGreaterThanOrEqual(1)
    }
    expect(top + hidden).toBe(7)
    expect(top).toBeGreaterThanOrEqual(5)
    expect(marks.slice(1, 3).every(({ size }) => size === 'full' || size === 'small')).toBe(true)
    // The words about the rest have their own line.
    if (hidden > 0)
      expect(
        resting(fit.leaf, { ...treeLayout(drawing, scaleOf(fit.leaf, fit, stage, 1)) }, stage).y +
          box.top
      ).toBeGreaterThanOrEqual(24)
  })

  it('test_a_size_without_room_for_a_generation_is_held_by_the_focus', () => {
    const drawing = fullFamily(7)
    const fit = treeFit(drawing, PHONE, 1)
    const at = (leaf: number) => treeLayout(drawing, scaleOf(leaf, fit, PHONE, 1))
    const [before, after] = [at(20), at(3)]
    const window = resting(20, before, PHONE)
    const card = before.marks.at(-1)!
    const finger = { x: window.x + card.x, y: window.y + card.y }

    expect(after.marks.length).toBeLessThan(before.marks.length)
    expect(Number.isFinite(zoomedAround(finger, window, before, after, 3).x)).toBe(true)
  })

  it('test_the_focus_is_never_shown_so_large_that_its_parents_are_out_of_sight', () => {
    const drawing = fullFamily(4)
    const fit = treeFit(drawing, PHONE, 1)
    const layoutAt = (leaf: number) => treeLayout(drawing, scaleOf(leaf, fit, PHONE, 1))
    const reach = (leaf: number) => {
      const { x, width } = layoutAt(leaf).marks[2]
      return x + width / 2
    }

    expect(reach(164)).toBeGreaterThan(PHONE.width / 2)
    expect(reach(leafWithParents(164, fit, PHONE, layoutAt))).toBeLessThanOrEqual(PHONE.width / 2)
    expect(leafWithParents(fit.leaf, fit, PHONE, layoutAt)).toBe(fit.leaf)
  })

  it('test_a_small_family_has_whole_cards', () => {
    expect(treeFit(drawnFamily(['1', '2', '3']), PHONE, 1).leaf).toBeGreaterThanOrEqual(150)
  })

  it('test_a_line_too_tall_starts_at_the_focus', () => {
    const drawing = deepFamily(100)
    const fit = treeFit(drawing, PHONE, 1)
    const layout = treeLayout(drawing, scaleOf(fit.leaf, fit, PHONE, 1))
    const { y } = resting(fit.leaf, layout, PHONE)

    expect(fit.isWhole).toBe(false)
    expect(smallestLeaf(fit)).toBeLessThanOrEqual(fit.leaf)
    expect(y).toBeGreaterThan(PHONE.height / 2)
    expect(y).toBeLessThanOrEqual(PHONE.height)
  })

  it('test_what_is_under_the_fingers_stays_there_while_it_grows', () => {
    const drawing = fullFamily(4)
    const fit = treeFit(drawing, PHONE, 1)
    const at = (leaf: number) => treeLayout(drawing, scaleOf(leaf, fit, PHONE, 1))
    const [before, after] = [at(24), at(48)]
    const window = resting(24, before, PHONE)
    const card = before.marks[20]
    const finger = { x: window.x + card.x, y: window.y + card.y }
    const next = zoomedAround(finger, window, before, after, 48)

    expect(next.x + after.marks[20].x).toBeCloseTo(finger.x)
    expect(next.y + after.marks[20].y).toBeCloseTo(finger.y)
  })

  it('test_the_drawing_never_leaves_the_stage_empty', () => {
    const box = { left: -500, right: 500, top: -900, bottom: 100 }

    for (const far of [-9000, 9000]) {
      const { x, y } = keptIn({ leaf: 24, x: far, y: far }, box, PHONE)
      expect(x + box.left).toBeLessThan(PHONE.width)
      expect(x + box.right).toBeGreaterThan(0)
      expect(y + box.top).toBeLessThan(PHONE.height)
      expect(y + box.bottom).toBeGreaterThan(0)
    }
    expect(keptIn({ leaf: 24, x: 200, y: 400 }, box, PHONE)).toEqual({ leaf: 24, x: 200, y: 400 })
  })

  it('test_a_card_out_of_sight_comes_in_with_the_least_move', () => {
    const window = { leaf: 24, x: 100, y: 300 }
    const card = { left: 300, right: 420, top: -200, bottom: -100 }

    expect(showing(window, card, PHONE)).toEqual({ leaf: 24, x: -40, y: 300 })
    expect(showing(window, { ...card, left: 0, right: 100 }, PHONE)).toEqual(window)
  })
})
