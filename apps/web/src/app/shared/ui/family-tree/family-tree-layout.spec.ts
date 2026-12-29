import { cpuMsInTurns } from '@monkiroots/shared/testing'
import {
  deepFamily,
  drawnFamily,
  fullFamily,
  treeMark,
  unevenFamily,
} from '../../../../testing/drawn-family'
import { treeLayout } from './family-tree-layout'
import type { TreeDrawing } from './family-tree-marks'

const at = (drawing: TreeDrawing, id: string) => treeLayout(drawing, 1).byId.get(id)!

describe('the layout of the family tree', () => {
  const uneven = drawnFamily(['1', '2', '3', '4', '5?', '6', '7', '4.', '12', '13?', '7+', '12+'])
  const family = drawnFamily(['1', '2', '3'], {
    partners: [treeMark('p1'), treeMark('p2')],
    children: [
      { ...treeMark('c1'), partner: 0 },
      { ...treeMark('c2'), partner: 1 },
      { ...treeMark('c3'), partner: -1 },
    ],
  })

  /** Eight persons in one generation and two in the next, one at each side. */
  const pointed = drawnFamily([...Array.from({ length: 15 }, (_, at) => `${at + 1}`), '16', '31'])
  const offering = fullFamily(3)
  for (const mark of offering.ancestors) {
    mark.actions = Array.from({ length: 4 }, () => ({ id: 'parents', label: 'Other parents' }))
  }

  it('test_a_child_stands_in_the_middle_below_the_parents_father_first', () => {
    for (const child of ['1', '3']) {
      const [father, mother] = [String(+child * 2), String(+child * 2 + 1)]
      expect(at(uneven, father).x).toBeLessThan(at(uneven, mother).x)
      expect((at(uneven, father).x + at(uneven, mother).x) / 2).toBeCloseTo(at(uneven, child).x)
    }
  })

  it('test_a_parent_alone_stands_right_above_the_child_and_the_other_is_a_gap_beside', () => {
    expect(at(uneven, '4').x).toBeCloseTo(at(uneven, '2').x)
    expect(at(uneven, '12').x).toBeCloseTo(at(uneven, '6').x)
    expect([at(uneven, '4').gap, at(uneven, '4').isEnd]).toEqual(['right', true])
    const mother = drawnFamily(['1', '2?', '3'])
    expect(at(mother, '3').gap).toBe('left')
    // Nobody stands in a gap.
    expect(treeLayout(uneven, 1).spots.map(({ mark }) => mark.kind)).not.toContain('unknown')
  })

  it('test_a_line_that_goes_on_alone_is_as_narrow_as_one_card', () => {
    const { box } = treeLayout(deepFamily(30), 1)

    expect(box.right - box.left).toBeLessThanOrEqual(3)
    expect(box.top).toBeLessThan(-30)
  })

  it('test_a_line_followed_far_up_moves_the_generations_below_by_a_quarter_of_a_card_at_most', () => {
    const places = ['1', '2', '3', '4', '5', '6', '7', '4+', '5+', '6+', '7+']
    const before = drawnFamily(places)
    const line = Array.from({ length: 20 }, (_, up) => [
      `${4n * 2n ** BigInt(up + 1)}`,
      `${4n * 2n ** BigInt(up + 1) + 1n}?`,
    ]).flat()
    const after = drawnFamily([...places.filter((place) => place !== '4+'), ...line])

    for (const id of ['1', '2', '3', '4', '5', '6', '7']) {
      expect(Math.abs(at(after, id).x - at(before, id).x)).toBeLessThan(0.25)
    }
    const width = (drawing: TreeDrawing) => treeLayout(drawing, 1).box.right
    expect(width(after) - width(before)).toBeLessThan(0.25)
  })

  it('test_a_generation_is_never_wider_than_the_four_grandparents_when_it_is_complete', () => {
    const { rows, spots } = treeLayout(fullFamily(9), 1)
    const rooms = Array.from({ length: 10 }, (_, row) => rows.get(row)!.room)

    expect(rooms.slice(0, 5)).toEqual([1, 1, 1, 0.5, 0.25])
    expect(rooms).toEqual([...rooms].sort((a, b) => b - a))
    const top = spots.filter(({ row }) => row === 9).map(({ x }) => x)
    expect(top.at(-1)! - top[0]).toBeLessThanOrEqual(3 * 1.4 + 1)
  })

  it.each([
    ['full', fullFamily(6)],
    ['uneven', uneven],
    ['with partners and children', family],
    ['a long line', deepFamily(40)],
    ['narrower at the top', pointed],
    ['with something to press below each card', offering],
  ])('test_nobody_takes_the_room_of_another: %s', (_name, drawing) => {
    const { spots, rows, focusHalf } = treeLayout(drawing, 1)
    for (const [row, { apart }] of rows) {
      const xs = spots
        .filter((spot) => spot.row === row)
        .map(({ x }) => x)
        .sort((a, b) => a - b)
      for (const [index, x] of xs.slice(1).entries()) {
        const least = row === 0 && index === 0 ? focusHalf + apart / 2 : apart
        expect(x - xs[index]).toBeGreaterThanOrEqual(least - 1e-9)
      }
    }
    const feet = [...rows].sort(([a], [b]) => a - b)
    for (const [index, [, above]] of feet.slice(1).entries()) {
      const below = feet[index][1]
      expect(above.foot + above.hang * above.room).toBeLessThanOrEqual(
        below.foot - below.tall * below.room + 1e-9
      )
    }
  })

  it('test_the_nearest_family_stands_farther_apart_than_the_generations_over_it', () => {
    const { rows } = treeLayout({ ...family, ancestors: fullFamily(4).ancestors }, 1)

    expect([-1, 0, 1, 2, 3].map((row) => rows.get(row)!.apart)).toEqual([1.4, 1.4, 1.4, 1.4, 0.5])
  })

  it('test_a_desktop_has_room_for_the_names_of_nine_children_and_a_phone_of_four', () => {
    const children = Array.from({ length: 9 }, (_, at) => ({ ...treeMark(`c${at}`), partner: -1 }))
    const room = (count: number, isRoomy: boolean) =>
      treeLayout({ ...family, children: children.slice(0, count) }, 1, isRoomy).rows.get(-1)!.room

    expect([room(4, false), room(9, true)]).toEqual([1, 1])
    expect(room(9, false)).toBeCloseTo(4 / 9)
  })

  it('test_a_generation_has_no_larger_cards_than_the_one_below_it', () => {
    const { rows } = treeLayout(pointed, 1)

    expect([3, 4].map((row) => rows.get(row)!.room)).toEqual([0.5, 0.5])
  })

  it.each([
    [6, 0.75],
    [8, 0.75],
    [12, 0.6],
    [12, 0.9],
  ])('test_the_grandparents_stay_together_whoever_is_above: %d up, %d', (generations, share) => {
    const { spots } = treeLayout(unevenFamily(generations, share), 1)
    const xs = spots.filter(({ row }) => row === 2).map(({ x }) => x)

    expect(xs).toHaveLength(4)
    expect(Math.max(...xs) - Math.min(...xs) + 1).toBeLessThanOrEqual(5.3)
  })

  it('test_what_grows_changes_the_size_of_nobody_in_the_first_drawing', () => {
    const start = 4
    const rooms = [4, 8, 11].map((up) => {
      const { rows } = treeLayout({ ...fullFamily(up), start }, 1)
      return Array.from({ length: up + 1 }, (_, row) => rows.get(row)!.room)
    })

    for (const grown of rooms) expect(grown.slice(0, 5)).toEqual(rooms[0])
    // Those that grew have one size, and it changes by whole steps only.
    for (const grown of rooms.slice(1)) {
      expect(new Set(grown.slice(5)).size).toBe(1)
      const steps = Math.log(grown[5] / grown[4]) / Math.log(0.75)
      expect(steps).toBeGreaterThanOrEqual(0)
      expect(steps).toBeCloseTo(Math.round(steps))
    }
    const line = [...fullFamily(4).ancestors.map(({ id }) => id), '32', '64', '128']
    const { rows } = treeLayout({ ...drawnFamily(line), start }, 1)
    expect(rows.get(7)!.room).toBe(rooms[0][4])
  })

  it.each([3, 6])(
    'test_the_grandparents_stay_together_however_much_grows_above: from %d',
    (start) => {
      const { spots } = treeLayout({ ...unevenFamily(12, 0.9), start }, 1)
      const xs = spots.filter(({ row }) => row === 2).map(({ x }) => x)

      expect(Math.max(...xs) - Math.min(...xs) + 1).toBeLessThanOrEqual(5.3)
    }
  )

  it('test_a_reference_takes_the_room_of_a_card', () => {
    const drawing = drawnFamily(['1', '2', '3', '4', '5=4', '6=4', '7=4', '8', '9', '9+'])
    const xs = ['4', '5', '6', '7'].map((id) => at(drawing, id).x)

    for (const [index, x] of xs.slice(1).entries()) expect(x - xs[index]).toBeGreaterThan(0.99)
  })

  it('test_an_opened_line_of_270_generations_takes_no_recursion', () => {
    const { spots, rows } = treeLayout(deepFamily(270), 1)

    expect(spots).toHaveLength(271)
    expect(rows.get(270)!.room).toBe(1)
  })

  it('test_the_layout_of_the_deepest_drawings_stays_within_its_budget', () => {
    const drawings = {
      ...{ twelve: unevenFamily(12, 0.97), line: deepFamily(280) },
      // More than the ceiling has.
      grown: { ...fullFamily(11), start: 6 },
    }
    const spent = cpuMsInTurns(5, () => ({
      twelve: () => treeLayout(drawings.twelve, 1),
      line: () => treeLayout(drawings.line, 1),
      grown: () => treeLayout(drawings.grown, 1),
    }))
    const { twelve, line, grown } = spent

    console.info(
      `tree layout: 12 up ${twelve[0].toFixed(1)} ms, line ${line[0].toFixed(1)} ms, grown ${grown[0].toFixed(1)} ms`
    )
    expect(twelve[0], twelve.join(', ')).toBeLessThan(LAYOUT_BUDGET_MS)
    expect(line[0], line.join(', ')).toBeLessThan(LAYOUT_BUDGET_MS)
    expect(grown[0], grown.join(', ')).toBeLessThan(LAYOUT_BUDGET_MS)
  })
})

/** Once for each drawing, never while a finger moves it. */
const LAYOUT_BUDGET_MS = 60
