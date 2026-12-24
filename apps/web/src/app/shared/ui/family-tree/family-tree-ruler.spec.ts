import { deepFamily, drawnFamily, fullFamily } from '../../../../testing/drawn-family'
import { treeLayout } from './family-tree-layout'
import { rulerMarks } from './family-tree-ruler'

const ALL = { left: -1e9, right: 1e9, top: -1e9, bottom: 1e9 }

describe('the generations beside the family tree', () => {
  const line = treeLayout(deepFamily(40), 1)
  const generations = (zoom: number, box = ALL) =>
    rulerMarks(line, zoom, box).map(({ generation }) => generation)

  it('test_each_generation_has_its_name_over_its_cards_when_there_is_room', () => {
    const marks = rulerMarks(line, 100, ALL)

    expect(marks.map(({ generation }) => generation)).toEqual(
      Array.from({ length: 40 }, (_, at) => at + 1)
    )
    for (const { generation, y } of marks) {
      const { foot, tall, room } = line.rows.get(generation)!
      expect(y).toBeLessThan(foot * 100)
      expect(y).toBeGreaterThanOrEqual((foot - tall * room) * 100)
    }
  })

  it('test_from_afar_the_round_generations_go_first_and_no_two_are_in_one_place', () => {
    expect(generations(4)).toEqual(expect.arrayContaining([10, 20, 30, 40]))
    expect(generations(4).length).toBeLessThan(7)
    expect(generations(9)).toContain(20)
    for (const zoom of [100, 40, 20, 9, 4]) {
      const ys = rulerMarks(line, zoom, ALL).map(({ y }) => y)
      for (const [at, y] of ys.slice(1).entries()) expect(ys[at] - y).toBeGreaterThanOrEqual(40)
    }
  })

  it('test_large_rows_have_their_names_also_below_a_thousand_dots', () => {
    const grown = treeLayout({ ...fullFamily(10), start: 3 }, 1)
    const found = rulerMarks(grown, 150, ALL).map(({ generation }) => generation)

    expect(found.slice(0, 2)).toEqual([1, 2])
    expect(found.length).toBeLessThan(8)
  })

  it('test_only_those_in_view_are_named', () => {
    const { foot } = line.rows.get(20)!
    const box = { ...ALL, top: foot * 100 - 200, bottom: foot * 100 + 100 }
    const found = generations(100, box)

    expect(found).toContain(20)
    expect(found.length).toBeLessThan(6)
  })

  it('test_a_row_that_has_only_notes_and_the_children_have_none', () => {
    const drawing = drawnFamily(['1', '2', '3', '2+', '3+'], {
      children: [{ ...fullFamily(0).ancestors[0], id: 'c', partner: -1 }],
    })

    expect(rulerMarks(treeLayout(drawing, 1), 100, ALL).map((mark) => mark.generation)).toEqual([1])
  })
})
