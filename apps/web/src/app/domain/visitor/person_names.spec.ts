import { buildTreeGraph } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { personNames } from './person_names'

const namesOf = (tree: ReturnType<typeof smallTree>, id: string) => {
  const graph = buildTreeGraph(tree)
  return personNames(graph, graph.persons[graph.indexById.get(id)!])
}

describe('the names of a person as a typed name is compared with them', () => {
  it('test_the_father_tells_where_the_first_surname_ends', () => {
    const tree = smallTree({
      kid: { father: 'dad', givenName: 'Ana Lucía', surname: 'de la Morplington Skrindle' },
      dad: { givenName: 'Krellan', surname: 'de la Morplington Vexlantis' },
    })

    expect(namesOf(tree, 'kid')).toEqual({
      given: ['ana', 'lucia'],
      first: ['morplington'],
      second: ['skrindle'],
      isWhole: false,
    })
  })

  it('test_a_field_that_nobody_can_split_is_one_surname_that_may_hold_two', () => {
    const tree = smallTree({ alone: { givenName: 'Tavrik', surname: 'Glimworth Skrindle' } })

    expect(namesOf(tree, 'alone')).toEqual({
      given: ['tavrik'],
      first: ['glimworth', 'skrindle'],
      second: [],
      isWhole: true,
    })
  })

  it('test_one_word_is_one_surname', () => {
    const tree = smallTree({ alone: { givenName: 'Tavrik', surname: 'Glimworth' } })

    expect(namesOf(tree, 'alone')).toMatchObject({ first: ['glimworth'], isWhole: false })
  })

  it('test_somebody_with_a_full_name_only_is_known_by_all_its_words', () => {
    const tree = smallTree({ alone: {} })
    tree.persons[0] = { ...tree.persons[0], givenName: '', displayName: 'Zelpha Ombravel' }

    expect(namesOf(tree, 'alone')).toEqual({
      given: ['zelpha', 'ombravel'],
      first: [],
      second: [],
      isWhole: false,
    })
  })

  it('test_a_hidden_name_has_no_words', () => {
    const tree = smallTree({ alone: { givenName: '', surname: '' } })

    expect(namesOf(tree, 'alone')).toEqual({ given: [], first: [], second: [], isWhole: false })
  })
})
