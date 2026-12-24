import { cpuMsInTurns } from '@monkiroots/shared/testing'
import { deepFamily, drawnFamily, fullFamily, treeMark } from '../../../../testing/drawn-family'
import {
  fittingName,
  LEAST_STEP,
  inSight,
  isPressable,
  linesOf,
  nearestMark,
  smallName,
  treeLayout,
  type PlacedMark,
  type TreeScale,
} from './family-tree-layout'
import type { TreeDrawing } from './family-tree-marks'
import { scaleOf, treeFit } from './family-tree-window'

const FAR: TreeScale = {
  leaf: 24,
  cap: 164,
  text: 1,
  width: 390,
  spread: 1,
  named: 0,
  beside: false,
}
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
    expect(marks.at(-1)!.size).toBe('dot')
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

  it.each([
    ['full', NEAR],
    ['small', { ...FAR, leaf: 100, cap: 100 }],
    ['mini', { ...FAR, leaf: 50, cap: 50 }],
    ['dot', { ...FAR, leaf: 12, cap: 12 }],
  ])('test_a_generation_has_one_size_and_height_with_a_portrait_or_without: %s', (size, scale) => {
    const drawing = fullFamily(3)
    for (const [at, mark] of drawing.ancestors.entries()) {
      if (at % 3 === 0) mark.portrait = { src: '/icons/icon-512.png', width: 4, height: 5 }
      if (at % 4 === 0) mark.name = 'Benigno Valdeluna de la Peñaluz y Monteniebla'
      if (at % 5 === 0) mark.lines = ['1900–1970', 'Legendary']
    }
    const { marks, lines } = treeLayout(drawing, scale)
    for (const row of [1, 2, 3]) {
      const cards = marks.filter((one) => one.row === row)
      expect(cards.map((one) => one.size)).toEqual(cards.map(() => size))
      expect(new Set(cards.map(({ width, height, y }) => `${width} ${height} ${y}`)).size).toBe(1)
      // Couples are joined at one height too.
      const joints = lines
        .filter(({ box }) => box.top === box.bottom && box.right > box.left)
        .filter(({ box }) => box.top < cards[0].y && box.top > cards[0].y - cards[0].height)
      expect(joints).toHaveLength(2 ** (row - 1))
      expect(new Set(joints.map(({ box }) => box.top)).size).toBe(1)
    }
  })

  it('test_the_focus_is_the_largest_card_and_has_room_for_the_largest_portrait', () => {
    const [focus, father] = treeLayout(fullFamily(1), NEAR).marks

    expect(focus.width).toBeGreaterThan(father.width)
    expect(focus.height).toBeGreaterThanOrEqual(120 + 18)
    expect(treeLayout(fullFamily(1), { ...NEAR, width: 200 }).marks[0].width).toBeLessThan(200)
  })

  it('test_on_a_low_stage_the_words_are_beside_the_frame_and_the_row_is_lower', () => {
    const drawing = fullFamily(3)
    const scale = { ...FAR, leaf: 40, cap: 40, width: 1200, named: 2 }
    const [below, beside] = [false, true].map((one) =>
      treeLayout(drawing, { ...scale, beside: one }).marks.filter(({ row }) => row === 1)
    )

    expect(beside.every((one) => one.beside && one.size === 'small')).toBe(true)
    expect(beside[0].height).toBeLessThanOrEqual(below[0].height * 0.6)
    expect(new Set(beside.map(({ height }) => height)).size).toBe(1)
  })

  it('test_a_partner_leaves_room_for_the_parents_on_a_phone', () => {
    const drawing = drawnFamily(['1', '2', '3', '4', '5', '6', '7'], {
      partners: [treeMark('p1')],
      children: [{ ...treeMark('c1'), partner: 0 }],
    })
    for (const width of [360, 390]) {
      const stage = { width, height: 520 }
      const fit = treeFit(drawing, stage, 1)
      const { marks, hidden, box } = treeLayout(drawing, scaleOf(fit.leaf, fit, stage, 1))
      expect([hidden, fit.isWhole]).toEqual([0, true])
      expect(box.right - box.left).toBeLessThanOrEqual(width)
      expect(marks.every(({ size }) => size !== 'dot')).toBe(true)
    }
  })

  it('test_a_family_wider_than_the_stage_hides_no_generation', () => {
    const partners = ['p1', 'p2', 'p3', 'p4', 'p5'].map((id) => treeMark(id))
    const drawing = { ...fullFamily(3), partners }
    const stage = { width: 390, height: 520 }
    const fit = treeFit(drawing, stage, 1)

    expect(fit.isWhole).toBe(false)
    expect(treeLayout(drawing, scaleOf(fit.leaf, fit, stage, 1)).hidden).toBe(0)
  })

  it('test_among_dots_there_are_only_persons_and_hairlines', () => {
    const { marks, lines } = treeLayout(uneven, { ...FAR, leaf: 12, cap: 12 })

    expect(marks.map(({ mark }) => mark.id)).toEqual(['1', '2', '3', '4', '6', '7', '12'])
    expect(lines.every(({ kind }) => kind === 'descent')).toBe(true)
    // A parent alone stands right above the child.
    const at = (id: string) => marks.find(({ mark }) => mark.id === id)!.x
    expect(at('12')).toBeCloseTo(at('6'))
  })

  it('test_no_two_dots_touch_and_a_generation_without_room_is_left_out', () => {
    const drawing = fullFamily(7)
    const all = treeLayout(drawing, { ...FAR, leaf: LEAST_STEP, cap: 100 })
    expect([all.top, all.hidden]).toEqual([7, 0])
    expect(overlaps(all.marks)).toEqual([])
    const top = all.marks.filter(({ row }) => row === 7)
    expect(top[1].x - top[1].width / 2 - (top[0].x + top[0].width / 2)).toBeGreaterThanOrEqual(1)

    const fewer = treeLayout(drawing, { ...FAR, leaf: LEAST_STEP - 0.01, cap: 100 })
    expect([fewer.top, fewer.hidden]).toEqual([6, 1])
    expect(fewer.marks).toHaveLength(127)
  })

  it('test_what_opens_a_branch_is_a_button_of_44_pixels_or_no_button', () => {
    const drawing = drawnFamily(['1', '2', '3', '2+', '3+'])
    const at = (leaf: number) =>
      treeLayout(drawing, { ...FAR, leaf, cap: leaf }).marks.filter(
        ({ mark }) => mark.kind === 'more'
      )
    for (const leaf of [164, 120, 84]) {
      for (const mark of at(leaf)) {
        expect(isPressable(mark)).toBe(true)
        expect(Math.min(mark.width, mark.height)).toBeGreaterThanOrEqual(44)
      }
    }
    expect(at(83).map(isPressable)).toEqual([false, false])
    expect(at(33)).toEqual([])
  })

  it.each([
    [['Krellan Quándrel'], 84, 1, 'Krellan Quándrel', 2],
    [['Ombria Tavrine van der Krell', 'Ombria van der Krell'], 84, 1, 'Ombria van der Krell', 2],
    [['Krellan Quándrel'], 84, 2, 'K.', 1],
    [[], 84, 1, 'Krellan', 1],
  ])(
    'test_a_small_card_has_the_first_surname_when_two_lines_are_enough: %j',
    (cardNames, width, text, name, lines) => {
      const mark = treeMark('2', 'Krellan Quándrel Wobble', {
        ...{ cardNames, shortNames: ['Krellan', 'K.'] },
      })
      expect(smallName(mark, width, text)).toEqual({ name, lines })
    }
  )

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
