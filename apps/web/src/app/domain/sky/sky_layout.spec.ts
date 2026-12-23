import { buildTreeGraph } from '@monkiroots/shared'
import { smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { skyLayout } from './sky_layout'
import { RIM, skyRadii } from './sky_scale'
import { spanningTree } from './spanning_tree'

const layoutOf = (tree: ReturnType<typeof smallTree>) => {
  const graph = buildTreeGraph(tree)
  const stars = spanningTree(graph, tree.rootPersonId)
  const starOf = (id: string) => stars.starOf[graph.indexById.get(id)!]
  return { ...stars, ...skyLayout(stars), starOf }
}
const large = () => syntheticTree({ seed: 7, personCount: 3000, depth: 14, spineLength: 60 })

describe('skyLayout', () => {
  it('test_the_side_of_the_father_is_on_the_left_and_the_pole_in_the_middle', () => {
    const { x, y, starOf } = layoutOf(
      smallTree({ me: { father: 'dad', mother: 'mum' }, dad: { father: 'a', mother: 'b' } })
    )

    expect([x[0], y[0]]).toEqual([0, 0])
    expect(x[starOf('dad')]).toBeLessThan(0)
    expect(x[starOf('mum')]).toBeGreaterThan(0)
    // From the top down the left side: the grandfather, then the grandmother.
    expect(y[starOf('a')]).toBeLessThan(y[starOf('b')])
  })

  it('test_every_star_is_on_the_ring_of_its_generation_inside_the_rim', () => {
    const { x, y, generations } = layoutOf(large())
    const radii = skyRadii(generations.at(-1)!)

    for (const [star, generation] of generations.entries()) {
      const radius = Math.hypot(x[star], y[star])
      expect(radius).toBeCloseTo(radii[generation], 5)
      expect(radius).toBeLessThan(RIM)
    }
  })

  it('test_a_branch_with_more_above_it_takes_more_room', () => {
    const { room, starOf } = layoutOf(
      smallTree({
        me: { father: 'dad', mother: 'mum' },
        mum: { father: 'c', mother: 'd' },
        c: { father: 'e', mother: 'f' },
      })
    )
    expect(room[starOf('mum')]).toBeGreaterThan(room[starOf('dad')])
    // A line alone is still seen next to a large branch.
    expect(room[starOf('dad')]).toBeGreaterThan(0.5)
  })

  it('test_no_branch_enters_the_room_of_another', () => {
    const { angle, room, hangsFrom, generations } = layoutOf(large())

    let last = { generation: 0, end: 0 }
    for (let star = 1; star < angle.length; star++) {
      const [start, end] = [angle[star] - room[star] / 2, angle[star] + room[star] / 2]
      const from = generations[star] === last.generation ? last.end : 0
      expect(start).toBeGreaterThan(from - 1e-9)
      last = { generation: generations[star], end }
      const child = hangsFrom[star]
      expect(start).toBeGreaterThan(angle[child] - room[child] / 2 - 1e-9)
      expect(end).toBeLessThan(angle[child] + room[child] / 2 + 1e-9)
    }
  })

  it('test_the_same_tree_and_viewer_give_the_same_chart_byte_for_byte', () => {
    const [one, other] = [layoutOf(large()), layoutOf(large())]
    expect(new Uint8Array(one.x.buffer)).toEqual(new Uint8Array(other.x.buffer))
    expect(new Uint8Array(one.y.buffer)).toEqual(new Uint8Array(other.y.buffer))
  })

  it('test_a_viewer_without_parents_is_laid_out', () => {
    expect(layoutOf(smallTree({ me: {} })).x).toEqual(new Float32Array(1))
  })
})
