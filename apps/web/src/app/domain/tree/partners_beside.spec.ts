import { partnersBeside } from './partners_beside'

const brief = (id: string) => ({ id })

describe('whoever the tree has beside a person', () => {
  it('test_those_who_had_a_child_with_them_come_before_those_the_tree_calls_a_partner', () => {
    const sheet = { coParents: [brief('ana'), brief('bex')], partners: [brief('cid')] }

    expect(partnersBeside(sheet).map(({ id }) => id)).toEqual(['ana', 'bex', 'cid'])
  })

  it('test_somebody_who_is_both_is_there_once', () => {
    const sheet = { coParents: [brief('ana')], partners: [brief('cid'), brief('ana')] }

    expect(partnersBeside(sheet).map(({ id }) => id)).toEqual(['ana', 'cid'])
  })

  it('test_a_person_alone_in_the_tree_has_nobody_beside_them', () => {
    expect(partnersBeside({ coParents: [], partners: [] })).toEqual([])
  })
})
