import { cpuMsInTurns } from '@monkiroots/shared/testing'
import { deepFamily, drawnFamily, fullFamily, treeMark } from '../../../../testing/drawn-family'
import { treeLayout, type TreeBox } from './family-tree-layout'
import type { TreeDrawing } from './family-tree-marks'
import {
  faceMiddle,
  isPressable,
  nearestPerson,
  personsInView,
  placed,
  treeSight,
  type PlacedMark,
} from './family-tree-sight'
import { wholeWindow } from './family-tree-window'

const ALL: TreeBox = { left: -1e9, right: 1e9, top: -1e9, bottom: 1e9 }
const sight = (drawing: TreeDrawing, zoom: number, box = ALL, text = 1) =>
  treeSight(treeLayout(drawing, text), zoom, box)
const points = (path: string) => path.match(/M/g)?.length ?? 0

function overlaps(marks: readonly PlacedMark[]): string[] {
  const boxes = marks.map(({ mark, x, y, width, height, hang }) => ({
    ...{ id: mark.id, left: x - width / 2, right: x + width / 2, top: y - height },
    bottom: y + hang,
  }))
  return boxes.flatMap((a, at) =>
    boxes
      .slice(at + 1)
      .filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
      .map((b) => `${a.id} and ${b.id}`)
  )
}

describe('what is in sight of the family tree', () => {
  const uneven = drawnFamily(['1', '2', '3', '4', '5?', '6', '7', '4.', '12', '13?', '7+', '12+'])
  const family = drawnFamily(['1', '2', '3'], {
    partners: [treeMark('p1'), treeMark('p2')],
    children: [
      { ...treeMark('c1'), partner: 0 },
      { ...treeMark('c2'), partner: 1 },
      { ...treeMark('c3'), partner: -1 },
    ],
  })

  it.each([
    ['full', fullFamily(5), 1],
    ['uneven', uneven, 1],
    ['with partners and children', family, 1],
    ['at 200 % text', uneven, 2],
  ])('test_no_card_covers_another_at_any_zoom: %s', (_name, drawing, text) => {
    for (const mark of drawing.ancestors.slice(1)) {
      if (mark.kind === 'person') mark.name = 'Benigno Valdeluna de la Peñaluz y Monteniebla'
      mark.actions = [{ id: 'parents', label: 'Other parents' }]
    }
    for (let zoom = 20; zoom < 6000; zoom *= 1.13) {
      expect(overlaps(sight(drawing, zoom * text, ALL, text).cards), `${zoom}`).toEqual([])
    }
  })

  it('test_whoever_is_not_in_the_tree_is_a_ring_alone_until_the_words_under_it_have_room', () => {
    const family = fullFamily(2)
    const ancestors = family.ancestors.map((mark) =>
      mark.id === '2' ? { ...mark, missing: true } : mark
    )
    const layout = treeLayout({ ...family, ancestors, start: 2 }, 1)
    const at = (id: string, zoom: number) => placed(layout, layout.byId.get(id)!, zoom)

    // Their words take two lines, and the row of the nearest family has one.
    expect(at('2', 56).size).toBe('mini')
    expect(at('3', 56).size).toBe('small')
    expect(faceMiddle(at('2', 56))).toBeCloseTo(faceMiddle(at('3', 56)))
    const near = at('2', 90)
    expect(near.size).toBe('small')
    expect(near.height - near.face).toBeGreaterThanOrEqual(2 * 20)
  })

  it('test_coming_nearer_turns_a_dot_into_a_frame_a_name_and_a_whole_card', () => {
    const drawing = fullFamily(8)
    const id = String(2 ** 8)
    const sizes = [84, 84 * 32, 84 * 64, 164 * 64].map((zoom) => {
      const layout = treeLayout(drawing, 1)
      return placed(layout, layout.byId.get(id)!, zoom).size
    })

    expect(sizes).toEqual(['dot', 'mini', 'small', 'full'])
  })

  it.each(['full', 'small', 'mini'])(
    'test_a_generation_has_one_size_with_a_portrait_or_without: %s',
    (size) => {
      const drawing = fullFamily(2)
      for (const [at, mark] of drawing.ancestors.entries()) {
        if (at % 3 === 0) mark.portrait = { src: '/icons/icon-512.png', width: 4, height: 5 }
        if (at % 4 === 0) mark.name = 'Benigno Valdeluna de la Peñaluz y Monteniebla'
        if (at % 5 === 0) mark.lines = ['1900–1970', 'Legendary']
      }
      const { cards } = sight(drawing, { full: 200, small: 100, mini: 50 }[size]!)
      for (const row of [1, 2]) {
        const all = cards.filter((one) => one.row === row)
        expect(all.map((one) => one.size)).toEqual(all.map(() => size))
        expect(new Set(all.map(({ width, height, y }) => `${width} ${height} ${y}`)).size).toBe(1)
      }
    }
  )

  it('test_the_focus_is_the_largest_card_and_stays_one_when_the_others_have_no_name', () => {
    const [focus, father] = sight(fullFamily(3), 170).cards
    expect(focus.width).toBeGreaterThan(father.width)
    expect(focus.height).toBeGreaterThan(120 + 17)

    const far = sight(fullFamily(6), 20).cards
    expect(far.map(({ mark }) => mark.id)).toEqual(['1'])
  })

  it('test_who_is_too_small_for_a_frame_is_a_point_of_a_path_and_no_card', () => {
    const drawing = fullFamily(6)
    drawing.ancestors[40].portrait = { src: '/p/41', width: 4, height: 5 }
    const { cards, dots } = sight(drawing, 100)
    const inPaths = dots.reduce((all, { path }) => all + points(path), 0)

    expect(inPaths + cards.length).toBe(127)
    expect(Math.max(...cards.map(({ row }) => row))).toBe(3)
    // One point is full: somebody has a portrait to be seen from nearer.
    expect(dots.filter(({ isHollow }) => !isHollow).map(({ path }) => points(path))).toEqual([1])
  })

  it('test_among_dots_there_are_only_persons_and_hairlines', () => {
    const { cards, dots, lines } = sight(uneven, 20)

    expect(cards.map(({ mark }) => mark.id)).toEqual(['1'])
    // 2, 3, 4, 6, 7 and 12, and nothing for the two edges above them.
    expect(dots.reduce((all, { path }) => all + points(path), 0)).toBe(6)
    expect([lines.couple, lines.gap]).toEqual(['', ''])
    expect(lines.descent).not.toBe('')
  })

  it('test_somebody_drawn_elsewhere_is_smaller_at_every_zoom_and_no_portrait_among_dots', () => {
    const drawing = drawnFamily(['1', '2', '3', '4', '5', '6=4', '7'])
    const [near, far] = [sight(drawing, 170), sight(drawing, 50)]
    const size = ({ cards }: typeof near, id: string) => cards.find(({ mark }) => mark.id === id)!

    expect([size(near, '4').size, size(near, '6').size]).toEqual(['full', 'small'])
    expect([size(far, '4').size, size(far, '6').size]).toEqual(['mini', 'mini'])
    expect(size(far, '6').width).toBeLessThan(size(far, '4').width)
    // Their faces are at one height, where the line of a couple is.
    expect(faceMiddle(size(near, '6'))).toBeCloseTo(faceMiddle(size(near, '4')), 6)
    const dots = sight(drawing, 20).dots.filter(({ id }) => id.length > 0)
    expect(dots.map(({ path }) => points(path)).reduce((all, one) => all + one, 0)).toBe(6)
    const widths = dots.map(({ width }) => width)
    expect(Math.min(...widths)).toBeLessThan(0.6 * Math.max(...widths))
  })

  it('test_a_finger_means_a_reference_too', () => {
    const layout = treeLayout(drawnFamily(['1', '2', '3', '4', '6=4']), 1)
    const { x, y } = placed(layout, layout.byId.get('6')!, 30)

    expect(nearestPerson(layout, 30, { x: x + 1, y: y - 1 })!.spot.mark.id).toBe('6')
  })

  it('test_a_gap_is_a_short_dashed_line_beside_or_above', () => {
    const { lines, cards } = sight(drawnFamily(['1', '2', '3', '4', '5?', '3.']), 170)
    const card = (id: string) => cards.find(({ mark }) => mark.id === id)!
    const [beside, above] = lines.gap
      .split('M')
      .slice(1)
      .map((one) => one.split(/[ L]/).map(Number))
      .sort((a, b) => a[1] - b[1])

    expect(cards.map(({ mark }) => mark.id)).toEqual(['1', '2', '3', '4'])
    expect(beside[0]).toBeCloseTo(card('4').x + card('4').face / 2, -0.5)
    expect(beside[2] - beside[0]).toBeLessThanOrEqual(28)
    expect(above[1] - above[3]).toBeLessThanOrEqual(17)
    expect(above[0]).toBeCloseTo(card('3').x, -0.5)
  })

  it('test_who_is_missed_in_the_nearest_family_has_a_place_and_farther_up_nobody_has', () => {
    const drawing = drawnFamily(['1', '2', '3?', '2.'])
    for (const mark of drawing.ancestors) mark.missing = mark.kind !== 'person'
    const { cards, lines } = sight(drawing, 100)
    const card = (id: string) => cards.find(({ mark }) => mark.id === id)!

    // One ring beside the father, and a pair of them with one line of words above him.
    expect(card('3').width).toBeCloseTo(card('2').width)
    expect(card('2.').width).toBeGreaterThan(1.8 * card('2').width)
    expect(faceMiddle(card('3'))).toBeCloseTo(faceMiddle(card('2')), 6)
    // The two of the pair are joined, and nothing else is a gap any more.
    expect(points(lines.gap)).toBe(1)
    // Among dots there is no room to say who is missing.
    expect(sight(drawing, 20).cards.map(({ mark }) => mark.id)).toEqual(['1'])
  })

  it('test_a_couple_is_joined_at_the_middle_of_their_faces', () => {
    const { cards, lines } = sight({ ...fullFamily(1), partners: [treeMark('p')] }, 100)
    const heights = lines.couple.match(/M\S+ [-\d.]+/g)!.map((one) => Number(one.split(' ')[1]))

    for (const { mark, ...one } of cards) {
      const middle = faceMiddle({ ...one, mark } as PlacedMark)
      expect(Math.min(...heights.map((y) => Math.abs(y - middle))), mark.id).toBeLessThan(3)
    }
  })

  it('test_only_what_the_box_touches_is_in_the_page', () => {
    const layout = treeLayout(fullFamily(12), 1)
    const zoom = 84 * 2 ** 10
    const one = placed(layout, layout.byId.get(String(2 ** 12 + 1000))!, zoom)
    const box = { left: one.x - 500, right: one.x + 500, top: one.y - 800, bottom: one.y + 300 }
    const { cards, dots, lines } = treeSight(layout, zoom, box)

    expect(cards).toContainEqual(one)
    expect(cards.length).toBeLessThan(40)
    expect(dots).toEqual([])
    expect(points(lines.couple) + points(lines.descent)).toBeLessThan(60)
    // No line of a million pixels: it ends a little beyond the box.
    const numbers = lines.couple.match(/-?[\d.]+/g)!.map(Number)
    for (const [at, value] of numbers.entries()) {
      const [from, to] = at % 2 === 0 ? [box.left, box.right] : [box.top, box.bottom]
      expect(value).toBeGreaterThanOrEqual(from - 10)
      expect(value).toBeLessThanOrEqual(to + 10)
    }
  })

  it('test_a_card_that_touches_the_edge_is_in_and_one_beyond_is_out', () => {
    const layout = treeLayout(fullFamily(1), 1)
    const { x, y, width, height } = placed(layout, layout.byId.get('2')!, 170)
    const ids = (box: TreeBox) => treeSight(layout, 170, box).cards.map(({ mark }) => mark.id)
    const right = x + width / 2
    const above = { left: x, right: x, top: y - height - 50, bottom: y - height }

    expect(ids({ left: right, right: right + 1, top: y - 1, bottom: y })).toEqual(['2'])
    expect(ids({ left: right + 1, right: right + 2, top: y - 1, bottom: y })).toEqual([])
    expect(ids(above)).toEqual(['2'])
    expect(ids({ ...above, bottom: y - height - 1 })).toEqual([])
  })

  it('test_a_line_is_in_sight_also_when_both_of_its_ends_are_not', () => {
    const layout = treeLayout(fullFamily(3), 1)
    const [focus, father, mother] = ['1', '2', '3'].map((id) =>
      placed(layout, layout.byId.get(id)!, 170)
    )
    const top = father.y - father.height
    const right = mother.x - mother.width / 2 - 1
    const between = { left: right - 10, right, top, bottom: father.y }
    const below = { left: -5, right: 5, top: father.y + 1, bottom: focus.y - focus.height - 1 }

    expect(points(treeSight(layout, 170, between).lines.couple)).toBe(1)
    expect(points(treeSight(layout, 170, below).lines.descent)).toBe(1)
    expect([between, below].flatMap((box) => treeSight(layout, 170, box).cards)).toEqual([])
  })

  it('test_a_line_beyond_a_side_is_not_drawn', () => {
    const layout = treeLayout(fullFamily(1), 1)
    const { x, y, width, height } = placed(layout, layout.byId.get('2')!, 170)
    const box = { left: x - width / 2, right: x + width / 2, top: y - height, bottom: y }
    const { lines } = treeSight(layout, 170, box)

    expect(points(lines.couple)).toBe(1)
    // The one down to the focus starts in the middle of the couple.
    expect(lines.descent).toBe('')
  })

  it('test_there_are_never_more_frames_than_a_stage_can_say_something_with', () => {
    // A desk with a stage and a margin around it, on every zoom.
    // Sixty-four lines go on side by side, so every row has as many.
    const lines = Array.from({ length: 24 * 64 }, (_, at) => {
      const up = BigInt(Math.floor(at / 64)) + 1n
      return `${BigInt(64 + (at % 64)) << up}`
    })
    const places = fullFamily(6).ancestors.map(({ id }) => id)
    const layout = treeLayout(drawnFamily([...places, ...lines]), 1)
    let most = 0
    for (let zoom = 30; zoom < 200_000; zoom *= 1.2) {
      const up = layout.rows.get(30)!.foot * zoom
      for (const share of [0, 0.3, 0.6, 0.9]) {
        const box = { left: -1920, right: 1920, top: up * share - 1200, bottom: up * share + 1200 }
        const { cards } = treeSight(layout, zoom, box)
        most = Math.max(most, cards.filter(({ size }) => size === 'mini').length)
      }
    }

    expect(most).toBeLessThanOrEqual(240)
    expect(most).toBeGreaterThan(120)
  })

  it('test_every_child_hangs_from_the_couple_it_belongs_to', () => {
    const { cards, lines } = sight(family, 170)
    const x = (id: string) => cards.find(({ mark }) => mark.id === id)!.x
    const falls = lines.descent
      .split('M')
      .slice(1)
      .map((one) => one.split(/[ L]/).map(Number))
      .filter(([x1, y1, x2, y2]) => x1 === x2 && y2 > 0 && y1 <= 0.5)
      .map(([x1]) => x1)

    expect(falls).toHaveLength(3)
    expect(falls[0]).toBeGreaterThan(0)
    expect(falls[0]).toBeLessThan(x('p1'))
    expect(falls[1]).toBeGreaterThan(x('p1'))
    expect(falls[1]).toBeLessThan(x('p2'))
    expect(falls[2]).toBe(0.5)
  })

  it('test_what_opens_a_line_is_a_button_of_44_pixels_or_no_button', () => {
    const drawing = drawnFamily(['1', '2', '3', '2+', '3+'])
    const edges = (zoom: number) =>
      sight(drawing, zoom).cards.filter(({ mark }) => mark.kind === 'more')
    for (const zoom of [170, 120, 84]) {
      expect(edges(zoom)).toHaveLength(2)
      for (const mark of edges(zoom)) {
        expect(isPressable(mark)).toBe(true)
        expect(Math.min(mark.width, mark.height)).toBeGreaterThanOrEqual(44)
      }
    }
    expect(edges(83).map(isPressable)).toEqual([false, false])
    expect(edges(33)).toEqual([])
  })

  it('test_a_finger_means_the_nearest_person_also_among_dots', () => {
    const layout = treeLayout(fullFamily(6), 1)
    for (const id of ['1', '2', '20', '100']) {
      for (const zoom of [20, 170]) {
        const { x, y, width } = placed(layout, layout.byId.get(id)!, zoom)
        const near = nearestPerson(layout, zoom, { x: x + width / 2 + 0.1, y: y - 0.5 })!
        expect(near.spot.mark.id).toBe(id)
        expect(near.distance).toBeCloseTo(0.1)
      }
    }
    expect(nearestPerson(layout, 170, { x: 9000, y: 0 })!.distance).toBeGreaterThan(1000)
  })

  it('test_whoever_has_a_part_in_view_is_there_by_generation_and_a_reference_is_not', () => {
    const drawing = drawnFamily(['1', '2', '3', '4', '5?', '6', '7=4', '4+'])
    const layout = treeLayout(drawing, 1)
    for (const zoom of [170, 60, 9]) {
      const seen = treeSight(layout, zoom, ALL)
      const ids = (generation: number, box: TreeBox) =>
        personsInView(seen, generation, zoom, box).map(({ id }) => id)
      const { x, y, width, height } = placed(layout, layout.byId.get('4')!, zoom)
      const [right, top] = [x + width / 2, y - height]

      expect([0, 1, 2, 3].map((generation) => ids(generation, ALL))).toEqual([
        [],
        ['2', '3'],
        ['4', '6'],
        [],
      ])
      expect(ids(2, { ...ALL, right })).toEqual(['4'])
      expect(ids(2, { ...ALL, left: right + 1 })).toEqual(['6'])
      expect(ids(2, { ...ALL, bottom: top - 1 })).toEqual([])
      expect(ids(2, { ...ALL, top: y + 1 })).toEqual([])
    }
  })

  it('test_who_is_in_view_of_thousands_costs_a_small_part_of_a_step_of_a_pan', () => {
    const layout = treeLayout({ ...fullFamily(11), start: 6 }, 1)
    const { zoom } = wholeWindow(layout, { width: 390, height: 580, top: 0 })
    const seen = treeSight(layout, zoom, ALL)
    const rows = Array.from({ length: 11 }, (_, at) => at + 1)
    const inView = () => rows.flatMap((row) => personsInView(seen, row, zoom, ALL))
    expect(inView()).toHaveLength(4094)
    const { all } = cpuMsInTurns(9, () => ({ all: inView }))

    console.info(`persons in view: 4,094 in ${all[0].toFixed(2)} ms`)
    expect(all[0], all.join(', ')).toBeLessThan(IN_VIEW_BUDGET_MS)
  })

  it('test_a_pinch_at_the_deepest_setting_fits_in_a_frame', () => {
    const [twelve, line] = [treeLayout(fullFamily(12), 1), treeLayout(deepFamily(280), 1)]
    const whole = wholeWindow(twelve, { width: 390, height: 580, top: 0 }).zoom
    const box = { left: -400, right: 800, top: -900, bottom: 900 }
    const spent = cpuMsInTurns(9, () => ({
      whole: () => treeSight(twelve, whole, box),
      half: () => treeSight(twelve, 700, box),
      near: () => treeSight(twelve, 84 * 1024, box),
      line: () => treeSight(line, 170, box),
    }))

    const cheapest = Object.entries(spent).map(([name, [ms]]) => `${name} ${ms.toFixed(1)} ms`)
    console.info(`tree in sight: ${cheapest.join(', ')}`)
    for (const rounds of Object.values(spent)) {
      expect(rounds[0], rounds.join(', ')).toBeLessThan(PINCH_BUDGET_MS)
    }
  })
})

const PINCH_BUDGET_MS = 16
const IN_VIEW_BUDGET_MS = 2
