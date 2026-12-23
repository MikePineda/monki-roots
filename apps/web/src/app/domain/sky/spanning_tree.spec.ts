import { buildTreeGraph, personIndex, treeStats, type TreeData } from '@monkiroots/shared'
import { smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { spanningTree } from './spanning_tree'

/** Each star as "person < child", in the order of the chart. */
function stars(tree: TreeData, viewerId = tree.rootPersonId) {
  const graph = buildTreeGraph(tree)
  const { rows, hangsFrom, generations, severalPaths } = spanningTree(graph, viewerId)
  const id = (star: number) => graph.persons[rows[star]]?.id ?? '-'
  return {
    links: Array.from(rows, (_, star) => `${id(star)} < ${id(hangsFrom[star])}`),
    generations: Array.from(generations),
    severalPaths: Array.from(rows, (_, star) => star)
      .filter((star) => severalPaths[star] === 1)
      .map(id),
  }
}

describe('spanningTree', () => {
  it('test_the_viewer_is_the_pole_and_every_ancestor_is_one_star', () => {
    for (const seed of [1, 2, 3]) {
      const tree = syntheticTree({ seed, personCount: 600, collapseRate: 0.3, spineLength: 30 })
      const graph = buildTreeGraph(tree)
      const { rows, hangsFrom } = spanningTree(graph, tree.rootPersonId)

      expect(rows[0]).toBe(personIndex(graph, tree.rootPersonId))
      expect(new Set(rows).size).toBe(rows.length)
      expect(rows.length - 1).toBe(treeStats(graph, tree.rootPersonId).distinctAncestors)
      expect(hangsFrom[0]).toBe(-1)
      for (let star = 1; star < rows.length; star++) {
        const child = rows[hangsFrom[star]]
        expect([graph.fatherOf[child], graph.motherOf[child]]).toContain(rows[star])
      }
    }
  })

  it('test_a_star_hangs_from_the_child_of_the_shortest_path', () => {
    // `shared` is a great-grandparent through the father and a grandparent through the mother.
    const tree = smallTree({
      me: { father: 'dad', mother: 'mum' },
      dad: { father: 'grandpa' },
      grandpa: { father: 'shared' },
      mum: { father: 'shared' },
    })

    expect(stars(tree)).toEqual({
      links: ['me < -', 'dad < me', 'mum < me', 'grandpa < dad', 'shared < mum'],
      generations: [0, 1, 1, 2, 2],
      severalPaths: ['shared'],
    })
  })

  it('test_between_equal_paths_the_side_of_the_father_goes_first', () => {
    const tree = smallTree({
      me: { father: 'dad', mother: 'mum' },
      dad: { mother: 'grandma' },
      mum: { father: 'mumsDad' },
      grandma: { father: 'shared' },
      mumsDad: { father: 'shared' },
    })
    expect(stars(tree).links.at(-1)).toBe('shared < grandma')

    // Within one side, the grandfather goes before the grandmother.
    const inner = smallTree({
      me: { mother: 'mum' },
      mum: { mother: 'grandma', father: 'grandpa' },
      grandma: { father: 'shared' },
      grandpa: { father: 'shared' },
    })
    expect(stars(inner).links.at(-1)).toBe('shared < grandpa')
  })

  it('test_whoever_is_above_a_shared_ancestor_is_reached_by_several_paths_too', () => {
    const tree = smallTree({
      me: { father: 'dad', mother: 'mum' },
      dad: { father: 'shared' },
      mum: { father: 'shared', mother: 'grandma' },
      shared: { mother: 'above' },
    })
    expect(stars(tree).severalPaths).toEqual(['shared', 'above'])
  })

  it('test_a_viewer_without_parents_is_a_pole_alone', () => {
    const tree = smallTree({ child: { father: 'me' } })
    expect(stars(tree, 'me')).toEqual({ links: ['me < -'], generations: [0], severalPaths: [] })
  })
})
