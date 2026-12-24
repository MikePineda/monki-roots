import { smallTree } from '@monkiroots/shared/testing'
import { annotateTree } from '../tree/annotated_tree'
import { ViewerPerspective } from '../tree/viewer_perspective'
import { AncestorHomes } from './ancestor_homes'
import { birthCenturies } from './birth_centuries'
import { familyTree } from './family_tree'
import { generationsAbove } from './generations_above'

function centuriesOf(people: Parameters<typeof smallTree>[0]) {
  const tree = annotateTree(smallTree(people))
  const { graph } = tree
  return Object.fromEntries(
    birthCenturies(
      familyTree(
        ...([tree, new ViewerPerspective(graph, 'me'), generationsAbove(graph)] as const),
        new AncestorHomes(graph, graph.indexById.get('me')!),
        { generations: 6, open: [] }
      )
    )
  )
}

describe('the centuries beside the family tree', () => {
  it('test_a_generation_has_the_century_of_most_of_its_births', () => {
    expect(
      centuriesOf({
        me: { father: 'dad', mother: 'mum', born: 1950, died: 2010 },
        dad: { father: 'a', mother: 'b', born: 1899 },
        mum: { father: 'c', born: 1901 },
        ...{ a: { born: 1790 }, b: { born: 1799 }, c: { born: 1801 } },
      })
    ).toEqual({ 0: 20, 1: 20, 2: 18 })
  })

  it('test_a_birth_that_nobody_recorded_and_somebody_living_date_nothing', () => {
    expect(
      centuriesOf({
        me: { father: 'dad', born: 1990, living: true },
        dad: { father: 'a', died: 1960 },
        a: { father: 'old', born: 1880 },
        old: { born: -40 },
      })
    ).toEqual({ 2: 19, 3: -1 })
  })

  it('test_a_reference_is_no_second_birth', () => {
    expect(
      centuriesOf({
        me: { father: 'dad', mother: 'mum' },
        dad: { father: 'x' },
        mum: { father: 'm', mother: 'n' },
        m: { father: 'x', mother: 'y' },
        n: { father: 'x', mother: 'z' },
        ...{ x: { born: 1690 }, y: { born: 1720 }, z: { born: 1730 } },
      })
    ).toEqual({ 2: 17, 3: 18 })
  })
})
