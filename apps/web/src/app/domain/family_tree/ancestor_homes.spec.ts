import { buildTreeGraph } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { AncestorHomes } from './ancestor_homes'

function homesOf(people: Parameters<typeof smallTree>[0]) {
  const graph = buildTreeGraph(smallTree(people))
  const homes = new AncestorHomes(graph, graph.indexById.get('me')!)
  const row = (id: string) => graph.indexById.get(id)!
  return { graph, homes, row, stepsOf: (id: string) => homes.stepsTo(row(id)) }
}

describe('the one place where an ancestor is drawn in full', () => {
  it('test_the_nearest_generation_wins_whatever_side_it_is_on', () => {
    const { stepsOf } = homesOf({
      me: { father: 'dad', mother: 'mum' },
      dad: { father: 'grandpa' },
      grandpa: { father: 'twice' },
      mum: { father: 'twice' },
      twice: { mother: 'above' },
    })

    expect(stepsOf('twice')).toBe('10')
    expect(stepsOf('above')).toBe('101')
  })

  it('test_in_one_generation_the_leftmost_place_wins', () => {
    const { stepsOf } = homesOf({
      me: { father: 'dad', mother: 'mum' },
      dad: { mother: 'both' },
      mum: { mother: 'both' },
    })

    expect(stepsOf('both')).toBe('01')
  })

  it('test_a_place_is_a_home_only_for_the_child_and_the_side_that_reached_them_first', () => {
    const { homes, row } = homesOf({
      me: { father: 'dad', mother: 'mum' },
      dad: { mother: 'both' },
      mum: { mother: 'both' },
    })

    expect(homes.isHome(row('dad'), 1)).toBe(true)
    expect(homes.isHome(row('mum'), 1)).toBe(false)
  })

  it('test_the_answer_does_not_depend_on_what_was_asked_before', () => {
    const people = {
      me: { father: 'dad', mother: 'mum' },
      dad: { father: 'a', mother: 'b' },
      mum: { father: 'c', mother: 'a2' },
      a: { father: 'x' },
      c: { father: 'x' },
      a2: { mother: 'b2' },
      b: { mother: 'b2' },
    }
    const far = homesOf(people)
    const near = homesOf(people)
    const ids = ['dad', 'mum', 'a', 'b', 'c', 'a2', 'x', 'b2']

    expect(ids.map(far.stepsOf).reverse()).toEqual([...ids].reverse().map(near.stepsOf))
    expect([far.stepsOf('x'), far.stepsOf('b2')]).toEqual(['000', '011'])
  })

  it('test_a_way_that_passes_through_a_second_place_leads_to_nobody', () => {
    const { homes, row } = homesOf({
      me: { father: 'dad', mother: 'mum' },
      dad: { mother: 'both' },
      mum: { mother: 'both' },
      both: { father: 'above' },
    })

    expect(homes.rowAt('010')).toBe(row('above'))
    expect(homes.rowAt('110')).toBeNull()
    expect(homes.rowAt('00')).toBeNull()
    expect(homes.rowAt('')).toBe(row('me'))
  })

  it('test_who_is_no_ancestor_has_no_place', () => {
    const { stepsOf } = homesOf({ me: { father: 'dad' }, brother: { father: 'dad' } })

    expect(stepsOf('brother')).toBeNull()
    expect(stepsOf('me')).toBe('')
  })
})
