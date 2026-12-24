import { cpuMsInTurns } from '@monkiroots/shared/testing'
import { deepFamily, drawnFamily, fullFamily, treeMark } from '../../../../testing/drawn-family'
import {
  fittingName,
  inSight,
  linesOf,
  nearestMark,
  treeLayout,
  type PlacedMark,
  type TreeScale,
} from './family-tree-layout'
import type { TreeDrawing } from './family-tree-marks'
import { scaleOf, treeFit } from './family-tree-window'

const FAR: TreeScale = { leaf: 24, cap: 164, text: 1, width: 390, spread: 1, named: 0 }
const NEAR: TreeScale = { ...FAR, leaf: 164 }

function overlaps(marks: readonly PlacedMark[]): string[] {
  const boxes = marks.map(({ mark, x, y, width, height }) => ({
    ...{ id: mark.id, left: x - width / 2, right: x + width / 2, top: y - height, bottom: y },
  }))
  return boxes.flatMap((a, at) =>
    boxes
      .slice(at + 1)
      .filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
      .map((b) => `${a.id} and ${b.id}`)
  )
}

const placed = (drawing: TreeDrawing, scale: TreeScale, id: string) =>
  treeLayout(drawing, scale).marks.find(({ mark }) => mark.id === id)!

describe('the layout of the family tree', () => {
  const uneven = drawnFamily(['1', '2', '3', '4', '5?', '6', '7', '4.', '12', '13?', '7+', '12+'])
  const family = drawnFamily(['1', '2', '3', '4+', '3.'].slice(0, 3), {
    partners: [treeMark('p1'), treeMark('p2')],
    children: [
      { ...treeMark('c1'), partner: 0 },
      { ...treeMark('c2'), partner: 1 },
      { ...treeMark('c3'), partner: -1 },
    ],
  })

  it.each([
    ['full, from afar', fullFamily(4), FAR],
    ['full, from near', fullFamily(4), NEAR],
    ['uneven, from afar', uneven, FAR],
    ['uneven, from near', uneven, NEAR],
    ['with partners and children', family, NEAR],
    ['at 200 % text', uneven, { ...NEAR, leaf: 328, cap: 328, text: 2 }],
  ])('test_no_card_covers_another: %s', (_name, drawing, scale) => {
    expect(overlaps(treeLayout(drawing, scale).marks)).toEqual([])
  })

  it('test_a_child_stands_in_the_middle_below_the_parents_father_first', () => {
    for (const child of ['1', '2', '3', '6']) {
      const [father, mother] = [String(+child * 2), String(+child * 2 + 1)]
      const at = (id: string) => placed(uneven, NEAR, id)
      expect(at(father).x).toBeLessThan(at(mother).x)
      expect((at(father).x + at(mother).x) / 2).toBeCloseTo(at(child).x)
      expect(at(father).y).toBeLessThan(at(child).y - at(child).height)
    }
  })

  it('test_a_generation_shares_its_line_and_the_children_are_below', () => {
    const { marks } = treeLayout(family, NEAR)
    const feet = (row: number) => new Set(marks.filter((one) => one.row === row).map(({ y }) => y))

    expect([...feet(0)]).toEqual([0])
    expect(feet(1).size).toBe(1)
    expect([...feet(-1)][0]).toBeGreaterThan(0)
  })

  it('test_the_cards_are_smaller_the_farther_they_are', () => {
    const { marks } = treeLayout(fullFamily(5), { ...FAR, leaf: 11 })
    const widths = [1, 2, 3, 4, 5].map((row) => marks.find((one) => one.row === row)!.width)

    expect(marks[0].size).toBe('full')
    expect(marks.at(-1)!.size).toBe('mini')
    expect(widths).toEqual([...widths].sort((a, b) => b - a))
  })

  it('test_a_couple_is_joined_and_a_gap_is_another_line', () => {
    const { lines } = treeLayout(drawnFamily(['1', '2', '3', '4', '5?', '3.']), NEAR)

    expect(lines.map(({ kind }) => kind)).toEqual(['couple', 'descent', 'gap', 'descent', 'gap'])
  })

  it('test_every_child_hangs_from_the_couple_it_belongs_to', () => {
    const { lines, marks } = treeLayout(family, NEAR)
    const partner = (id: string) => marks.find(({ mark }) => mark.id === id)!.x
    const descents = lines.filter(({ kind, box }) => kind === 'descent' && box.bottom > 0)

    // A fall, a bar and the drop to the child, for each of the three.
    expect(descents).toHaveLength(9)
    const falls = [descents[0], descents[3], descents[6]].map(({ box }) => box.left)
    expect(falls[0]).toBeGreaterThan(0)
    expect(falls[0]).toBeLessThan(partner('p1'))
    expect(falls[1]).toBeGreaterThan(partner('p1'))
    expect(falls[1]).toBeLessThan(partner('p2'))
    expect(falls[2]).toBe(0)
  })

  it('test_a_portrait_takes_its_room_and_nothing_stands_where_there_is_none', () => {
    const portrait = { src: '/icons/icon-512.png', width: 4, height: 5 }
    const [plain, pictured] = [undefined, portrait].map((one) => {
      const drawing = drawnFamily(['1'])
      drawing.ancestors[0].portrait = one
      return placed(drawing, NEAR, '1').height
    })

    expect(pictured - plain).toBe(88)
  })

  it('test_a_line_of_270_generations_takes_no_recursion_and_little_of_the_page', () => {
    const drawing = deepFamily(270)
    const layout = treeLayout(drawing, NEAR)

    expect(layout.marks).toHaveLength(541)
    expect(layout.box.top).toBeLessThan(-20_000)
    const seen = inSight(layout, { left: -600, right: 600, top: -1500, bottom: 700 })
    expect(seen.marks.length).toBeLessThan(40)
    expect(seen.lines.length).toBeLessThan(40)
  })

  it('test_a_finger_means_the_nearest_mark', () => {
    const layout = treeLayout(fullFamily(4), FAR)
    const mark = layout.marks.at(-1)!
    const at = { x: mark.x + mark.width / 2 + 3, y: mark.y - 2 }

    expect(nearestMark(layout, at).mark).toBe(mark)
    expect(nearestMark(layout, at).distance).toBeCloseTo(3)
    expect(nearestMark(layout, { x: 9000, y: 0 }).distance).toBeGreaterThan(1000)
  })

  it.each([
    ['Zelpha Glimworth', 20, 1],
    ['Zelpha Glimworth', 10, 2],
    ['Benigno Valdeluna de la Peñaluz y Monteniebla', 16, 4],
    ['Aaaaaaaaaaaaaaaaaaaaaaaa', 10, 3],
  ])('test_a_name_wraps_whole_words: %s in %d letters', (name, letters, lines) => {
    expect(linesOf(name, letters)).toBe(lines)
  })

  it('test_a_small_card_shows_the_first_name_that_fits', () => {
    const names = ['María Inés Glimworth', 'María', 'M. G.']

    expect(names.map((_, at) => fittingName(names, [200, 50, 20][at], 1))).toEqual(names)
    expect(fittingName(names, 50, 2)).toBe('M. G.')
    expect(fittingName([], 50, 1)).toBe('')
  })

  it('test_a_finger_moves_and_enlarges_the_largest_drawings_within_a_frame', () => {
    const stage = { width: 390, height: 580 }
    const drawings = { seven: fullFamily(7), deep: deepFamily(273) }
    const fits = {
      seven: treeFit(drawings.seven, stage, 1),
      deep: treeFit(drawings.deep, stage, 1),
    }
    const again = (name: 'seven' | 'deep') => () =>
      treeLayout(drawings[name], scaleOf(30, fits[name], stage, 1))
    const spent = cpuMsInTurns(5, () => ({
      fit: () => treeFit(drawings.seven, stage, 1),
      fitDeep: () => treeFit(drawings.deep, stage, 1),
      seven: again('seven'),
      deep: again('deep'),
    }))

    const cheapest = Object.entries(spent).map(([name, [ms]]) => `${name} ${ms.toFixed(1)} ms`)
    console.info(`family tree layout: ${cheapest.join(', ')}`)
    expect(spent.seven[0]).toBeLessThan(16)
    expect(spent.deep[0]).toBeLessThan(16)
    // Once for each drawing.
    expect(spent.fit[0]).toBeLessThan(150)
    expect(spent.fitDeep[0]).toBeLessThan(150)
  })
})
