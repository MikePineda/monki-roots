import {
  deepFamily,
  drawnFamily,
  fullFamily,
  treeMark,
  unevenFamily,
} from '../../../../testing/drawn-family'
import { frameFrom, frameOfLine, isRoomyStage, openingFrame } from './family-tree-frame'
import { treeLayout, type TreeLayout, type TreeSpot } from './family-tree-layout'
import type { TreeDrawing } from './family-tree-marks'
import { boxAround, placed } from './family-tree-sight'
import type { TreeStage, TreeWindow } from './family-tree-window'

const PHONE = { width: 390, height: 412, top: 28 }
const PHONE_WHOLE = { width: 390, height: 787, top: 88 }
const LANDSCAPE = { width: 844, height: 390, top: 60, corner: { width: 250, height: 57 } }
const NOTCHED = { width: 844, height: 369, top: 60, side: 47, corner: { width: 297, height: 78 } }
const DESK = { width: 1440, height: 900, top: 60, corner: { width: 250, height: 57 } }
const STAGES: [string, TreeStage][] = [
  ['phone', PHONE],
  ['small phone', { width: 360, height: 384, top: 28 }],
  ['phone, whole screen', PHONE_WHOLE],
  ['landscape', LANDSCAPE],
  ['landscape with a notch', NOTCHED],
  ['desk', DESK],
]
const NAMED = ['small', 'full']

const family = (partners: number, children: number) => ({
  ...fullFamily(5),
  partners: Array.from({ length: partners }, (_, at) => treeMark(`p${at}`)),
  children: Array.from({ length: children }, (_, at) => ({ ...treeMark(`c${at}`), partner: 0 })),
})
const DRAWINGS: [string, TreeDrawing][] = [
  ['full', fullFamily(6)],
  ['twelve generations', fullFamily(12)],
  ['uneven', unevenFamily(6, 0.75)],
  ['uneven and deep', unevenFamily(12, 0.6)],
  ['one parent', drawnFamily(['1', '2', '3?', '4', '5'])],
  ['with a partner and children', family(1, 3)],
  ['with four partners', family(4, 0)],
  ['with a partner and one child', family(1, 1)],
  ['with a partner and nine children', family(1, 9)],
  ['with children and no partner', family(0, 2)],
]
const CASES = STAGES.flatMap(([on, stage]) =>
  DRAWINGS.map(([name, drawing]) => ({ on, stage, name, drawing }))
)

const isPerson = ({ mark }: TreeSpot) => mark.kind === 'person'

/** The ids of the cards that are whole on the stage, and of those that an edge cuts. */
function onStage(layout: TreeLayout, { zoom, x, y }: TreeWindow, stage: TreeStage, least = 0) {
  const [whole, cut]: [string[], string[]] = [[], []]
  const [side, corner] = [stage.side ?? 0, stage.corner]
  for (const spot of layout.spots) {
    if (spot.row < least) continue
    const box = boxAround(placed(layout, spot, zoom))
    const [left, right, top, bottom] = [x + box.left, x + box.right, y + box.top, y + box.bottom]
    // Whoever comes next in a row can be behind the notch.
    if (right <= side || left >= stage.width - side || bottom <= stage.top || top >= stage.height)
      continue
    const isUnder = corner && left < corner.width && bottom > stage.height - corner.height
    const isWhole =
      left >= side && right <= stage.width - side && top >= stage.top && bottom <= stage.height
    ;(isWhole && !isUnder ? whole : cut).push(spot.mark.id)
  }
  return { whole, cut }
}

describe('what the family tree shows before anybody moves it', () => {
  it.each(CASES)(
    'test_no_card_is_cut_and_the_focus_is_whole: $name on a $on',
    ({ stage, drawing }) => {
      const layout = treeLayout(drawing, 1)
      const window = openingFrame(layout, stage)
      const { whole, cut } = onStage(layout, window, stage, -1)
      const focus = boxAround(placed(layout, layout.spots[0], window.zoom))

      expect(cut).toEqual([])
      // With their parents, on every stage.
      const parents = ['2', '3'].filter((id) => layout.byId.has(id))
      expect(whole).toEqual(expect.arrayContaining(['1', ...parents]))
      expect(window.zoom).toBeGreaterThanOrEqual(42)
      expect(NAMED).toContain(placed(layout, layout.spots[0], window.zoom).size)
      expect(window.x + focus.left).toBeGreaterThanOrEqual((stage.side ?? 0) + 6)
      expect(window.x + focus.right).toBeLessThanOrEqual(stage.width - (stage.side ?? 0) - 6)
      expect(window.y + focus.bottom).toBeLessThanOrEqual(stage.height - 6)
    }
  )

  /** What the page really leaves: two phones, one with whoever was chosen over it, a desktop. */
  const REAL: [string, TreeStage, number][] = [
    ['phone of 390', { width: 358, height: 387, top: 38 }, 3],
    ['phone of 412', { width: 380, height: 382, top: 38 }, 3],
    ['phone with somebody chosen', { width: 358, height: 259, top: 38 }, 1],
    ['desktop', { width: 708, height: 645, top: 102, corner: { width: 270, height: 70 } }, 5],
  ]
  it.each(
    REAL.flatMap(([on, stage, kids]) =>
      [fullFamily(6), unevenFamily(12, 0.6), family(1, 1), family(1, kids), family(2, 0)].map(
        (drawing, at) => ({ on, stage, drawing, at })
      )
    )
  )(
    'test_at_first_sight_the_nearest_family_has_its_names: $on, family $at',
    ({ stage, drawing }) => {
      for (const mark of drawing.ancestors) {
        mark.name = 'Benigno Valdeluna de la Peñaluz y Monteniebla'
        mark.lines = ['1900–1970', 'Legendary']
      }
      const layout = treeLayout(drawing, 1, isRoomyStage(stage))
      const window = openingFrame(layout, stage)
      const { whole, cut } = onStage(layout, window, stage, -1)
      const near = whole
        .map((id) => layout.byId.get(id)!)
        .filter((spot) => spot.row <= 2 && isPerson(spot))

      expect(cut).toEqual([])
      expect(whole).toEqual(expect.arrayContaining(['1', '2', '3', '4', '5', '6', '7']))
      for (const spot of near) {
        const { size, face, width } = placed(layout, spot, window.zoom)
        expect(NAMED, spot.mark.id).toContain(size)
        expect(face).toBeGreaterThanOrEqual(34)
        // Eight letters of the smallest type.
        expect(width).toBeGreaterThanOrEqual(64)
      }
    }
  )

  /** Of the full family and of an uneven one, whose far generations are narrow. */
  const SHOWN: [string, TreeStage, Record<number, [number, number]>][] = [
    ['phone', PHONE, { 3: [3, 3], 6: [6, 6], 10: [10, 10], 12: [12, 12] }],
    ['phone, whole screen', PHONE_WHOLE, { 3: [3, 3], 6: [6, 6], 10: [10, 10], 12: [12, 12] }],
    ['landscape', LANDSCAPE, { 3: [3, 3], 6: [6, 6], 10: [10, 10], 12: [12, 12] }],
    ['desk', DESK, { 3: [3, 3], 6: [6, 6], 10: [10, 10], 12: [12, 12] }],
  ]
  it.each(
    SHOWN.flatMap(([on, stage, depths]) =>
      Object.entries(depths).map(([depth, shown]) => ({ on, stage, depth: Number(depth), shown }))
    )
  )('test_generations_come_before_large_cards: $depth on a $on', ({ stage, depth, shown }) => {
    const found = [fullFamily(depth), unevenFamily(depth, 0.75)].map((drawing) => {
      const layout = treeLayout(drawing, 1)
      const { whole } = onStage(layout, openingFrame(layout, stage), stage)
      const persons = whole.map((id) => layout.byId.get(id)!).filter(isPerson)
      return Math.max(...persons.map(({ row }) => row))
    })

    expect(found).toEqual(shown)
  })

  it('test_a_line_alone_is_followed_until_the_names_of_the_nearest_would_go', () => {
    const layout = treeLayout(deepFamily(12), 1)
    for (const [stage, shown] of [
      [PHONE, 4],
      [DESK, 11],
    ] as const) {
      const window = openingFrame(layout, stage)
      const { whole } = onStage(layout, window, stage)

      expect(whole).toHaveLength(shown + 1)
      expect(window.zoom).toBeGreaterThanOrEqual(52)
    }
  })

  it('test_of_the_zooms_with_the_same_generations_it_has_the_largest', () => {
    const layout = treeLayout(fullFamily(6), 1)
    const { zoom, ...at } = openingFrame(layout, DESK)
    const { box } = layout

    expect(zoom).toBeGreaterThan(84)
    expect(-box.top * zoom).toBeGreaterThan((DESK.height - DESK.top) * 0.9)
    expect(at.x).toBeCloseTo(DESK.width / 2, 0)
  })

  it.each([
    ['one child', family(1, 1)],
    ['three children', family(1, 3)],
    ['a row of nine', family(1, 9)],
    ['no partner', family(0, 2)],
    ['four partners and a row of nine', family(4, 9)],
    [
      'four partners, their parents and a child',
      { ...family(4, 1), ancestors: fullFamily(1).ancestors },
    ],
  ])('test_the_children_are_whole_or_outside_on_a_stage_of_any_height: %s', (_name, drawing) => {
    for (const isRepeated of [false, true]) {
      const [focus] = drawing.ancestors
      focus.actions = isRepeated ? [{ id: 'repeated', label: 'Also there' }] : []
      const layout = treeLayout(drawing, 1)
      for (let height = 240; height < 1100; height += 10) {
        const stage = { width: 390, height, top: 28 }
        const { whole, cut } = onStage(layout, openingFrame(layout, stage), stage, -1)
        expect([height, cut]).toEqual([height, []])
        expect(whole).toContain('1')
      }
    }
  })

  it('test_what_grew_is_no_part_of_the_first_view', () => {
    const stage = { width: 390, height: 600, top: 0 }
    const grown = treeLayout({ ...fullFamily(7), start: 3 }, 1)
    const { zoom, y } = openingFrame(grown, stage)
    const [third, fourth] = [3, 4].map((row) => y + grown.rows.get(row)!.foot * zoom)

    expect(third).toBeGreaterThan(fourth)
    expect(third).toBeGreaterThan(6)
    expect(fourth).toBeLessThanOrEqual(6)
  })

  it('test_the_children_are_in_it_when_there_is_room', () => {
    const layout = treeLayout({ ...family(1, 3), ancestors: fullFamily(2).ancestors }, 1)
    const stage = { width: 1000, height: 1200, top: 0 }

    expect(onStage(layout, openingFrame(layout, stage), stage, -1)).toEqual({
      whole: expect.arrayContaining(['1', '2', 'p0', 'c0', 'c2']),
      cut: [],
    })
  })

  it('test_a_small_family_has_whole_cards_and_not_larger', () => {
    const layout = treeLayout(drawnFamily(['1', '2', '3']), 1)

    expect(openingFrame(layout, DESK).zoom).toBeCloseTo(164)
  })

  it('test_with_letters_twice_as_large_the_focus_is_whole', () => {
    const layout = treeLayout(fullFamily(4), 2)
    const window = openingFrame(layout, { ...PHONE, top: 56 })
    const focus = placed(layout, layout.spots[0], window.zoom)

    expect(NAMED).toContain(focus.size)
    expect(window.x - focus.width / 2).toBeGreaterThanOrEqual(6)
    expect(window.x + focus.width / 2).toBeLessThanOrEqual(384)
  })

  it.each(STAGES)('test_a_step_up_a_line_shows_its_end_whole_in_the_middle: %s', (_name, stage) => {
    const line = Array.from({ length: 10 }, (_, up) => 4n * 2n ** BigInt(up + 1))
    const ends = `${line.at(-1)}+`
    for (const mothers of [true, false]) {
      const parents = line.flatMap((one) => [`${one}`, `${one + 1n}${mothers ? '' : '?'}`])
      const layout = treeLayout(
        drawnFamily(['1', '2', '3', '4', '5', '6', '7', ...parents, ends]),
        1
      )
      const end = layout.byId.get(ends)!
      const window = frameOfLine(layout, end, stage)!
      const { whole, cut } = onStage(layout, window, stage)

      expect(cut).toEqual([])
      expect(whole).toEqual(expect.arrayContaining([ends, `${line.at(-1)}`]))
      // Straight, or leaning to the side of the other parents.
      const middle = whole.map((id) => window.x + layout.byId.get(id)!.x * window.zoom)
      const off = (Math.min(...middle) + Math.max(...middle)) / 2 - stage.width / 2
      expect(Math.abs(off)).toBeLessThan(3)
      // And no large empty part below it.
      const lowest = Math.max(
        ...whole.map((id) => window.y + placed(layout, layout.byId.get(id)!, window.zoom).y)
      )
      expect(stage.height - lowest).toBeLessThan((stage.corner?.height ?? 0) + 180)
    }
  })

  it('test_the_row_below_a_line_is_never_cut_however_high_the_stage_is', () => {
    const drawing = deepFamily(12)
    drawing.ancestors[1].name = 'Benigno Valdeluna de la Peñaluz y Monteniebla'
    const layout = treeLayout(drawing, 1)
    const end = layout.byId.get(String(2 ** 12))!
    for (let height = 200; height < 1400; height += 10) {
      const stage = { width: 390, height, top: 28 }
      const window = frameOfLine(layout, end, stage)!
      expect(onStage(layout, window, stage).cut, `${height}`).toEqual([])
    }
  })

  it('test_a_low_stage_has_the_generations_above_rather_than_the_child', () => {
    const layout = treeLayout(family(1, 1), 1)
    const [low, high] = [300, 460].map((height) => {
      const stage = { width: 390, height, top: 28 }
      return onStage(layout, openingFrame(layout, stage), stage, -1).whole
    })

    // Fewer dots than before the nearest family had names, and all of that family.
    expect(low).toEqual(expect.arrayContaining(['1', '2', '3', '4', '5', '6', '7', '8', '15']))
    expect(low).not.toContain('c0')
    expect(high).toHaveLength(65)
  })

  it('test_the_children_below_a_short_line_are_never_cut', () => {
    const layout = treeLayout(family(1, 9), 1)
    const end = layout.byId.get('2')!
    for (let height = 240; height < 1300; height += 20) {
      const stage = { width: 1280, height, top: 28 }
      const { cut } = onStage(layout, frameOfLine(layout, end, stage)!, stage, -1)
      expect([height, cut]).toEqual([height, []])
    }
  })

  it('test_a_generation_below_the_frame_of_somebody_else_is_never_cut', () => {
    const layout = treeLayout({ ...family(4, 1), ancestors: fullFamily(1).ancestors }, 1)
    for (let height = 400; height < 1300; height += 20) {
      const stage = { width: 1280, height, top: 28 }
      const window = frameFrom(layout, layout.byId.get('2')!, stage)!
      expect([height, onStage(layout, window, stage, -1).cut]).toEqual([height, []])
    }
  })

  it('test_from_somebody_else_they_and_whoever_is_above_them_are_whole', () => {
    const layout = treeLayout(fullFamily(7), 1)
    const window = frameFrom(layout, layout.byId.get('9')!, PHONE_WHOLE)!
    const { whole } = onStage(layout, window, PHONE_WHOLE)

    expect(whole).toEqual(expect.arrayContaining(['8', '9', '16', '19']))
  })
})
