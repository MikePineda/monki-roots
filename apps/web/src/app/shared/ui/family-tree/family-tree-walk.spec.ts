import { drawnFamily, treeMark } from '../../../../testing/drawn-family'
import { otherPlace, stepOnTree, type TreeStep } from './family-tree-walk'

describe('walking the family tree with the keyboard', () => {
  const drawing = drawnFamily(['1', '2', '3', '4', '5?', '3+', '4.'], {
    partners: [treeMark('p1'), treeMark('p2')],
    children: [
      { ...treeMark('c1'), partner: -1 },
      { ...treeMark('c2'), partner: 1 },
    ],
  })

  it.each<[string, TreeStep, string | null]>([
    ['1', 'father', '2'],
    ['1', 'mother', '3'],
    // One mark stands for both parents.
    ['3', 'father', '3+'],
    ['3', 'mother', '3+'],
    // A gap, and the end.
    ['2', 'mother', null],
    ['4', 'father', null],
    ['4', 'down', '2'],
    ['3+', 'down', '3'],
    ['1', 'down', 'c1'],
    ['p2', 'down', 'c2'],
    ['p1', 'down', null],
    ['c2', 'father', '1'],
    ['c2', 'mother', 'p2'],
    ['c1', 'mother', null],
    ['p1', 'father', null],
    ['2', 'right', '3'],
    ['3', 'right', null],
    ['4', 'right', '3+'],
    ['1', 'right', 'p1'],
    ['p2', 'left', 'p1'],
    ['c2', 'left', 'c1'],
    ['1', 'left', null],
  ])('test_from_%s_%s_leads_to_%s', (from, step, to) => {
    expect(stepOnTree(drawing, from, step)).toBe(to)
  })

  it('test_the_places_of_one_person_lead_to_each_other', () => {
    const twice = drawnFamily(['1', '2', '3', '4', '6'])
    for (const at of [3, 4]) twice.ancestors[at].key = 'founder'

    expect(otherPlace(twice, '4')).toBe('6')
    expect(otherPlace(twice, '6')).toBe('4')
    expect(otherPlace(twice, '2')).toBeNull()
  })
})
