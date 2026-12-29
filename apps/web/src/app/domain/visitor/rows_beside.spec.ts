import { buildTreeGraph } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { childRows, rowsBeside } from './rows_beside'

const tree = smallTree(
  {
    root: { father: 'dad', mother: 'mum' },
    half: { father: 'dad', mother: 'first' },
    alone: { father: 'dad' },
    dad: {},
    mum: {},
    first: {},
    wife: {},
    single: {},
  },
  {
    couples: [
      { person1Id: 'wife', person2Id: 'dad', marriage: null },
      { person1Id: 'dad', person2Id: 'mum', marriage: null },
    ],
  }
)
const graph = buildTreeGraph(tree)
const row = (id: string) => graph.indexById.get(id)!
const ids = (rows: number[]) => rows.map((at) => graph.persons[at].id)

describe('who the tree has beside a person', () => {
  it('test_the_other_parents_of_their_children_come_first_then_their_partners_each_once', () => {
    expect(ids(rowsBeside(graph, row('dad')))).toEqual(['mum', 'first', 'wife'])
    expect(ids(rowsBeside(graph, row('wife')))).toEqual(['dad'])
    expect(ids(rowsBeside(graph, row('mum')))).toEqual(['dad'])
  })

  it('test_somebody_alone_has_nobody_beside_them', () => {
    expect(rowsBeside(graph, row('single'))).toEqual([])
    expect(rowsBeside(graph, row('root'))).toEqual([])
  })

  it('test_the_children_of_one_are_all_theirs_and_of_two_those_they_had_together', () => {
    expect(ids(childRows(graph, row('dad')))).toEqual(['root', 'half', 'alone'])
    expect(ids(childRows(graph, row('dad'), row('mum')))).toEqual(['root'])
    expect(ids(childRows(graph, row('dad'), row('first')))).toEqual(['half'])
    expect(childRows(graph, row('dad'), row('wife'))).toEqual([])
    expect(childRows(graph, row('single'))).toEqual([])
  })
})
