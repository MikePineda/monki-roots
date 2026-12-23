import type { Kinship } from '@monkiroots/shared'
import { kinshipSentence, shortKinship } from './kinship_phrase'
import type { PartnerTie } from './kinship_view'

const view = (value: Kinship, es = 'x', tie: PartnerTie | null = null) => ({
  value,
  label: { es, en: 'y' },
  tie,
})
const ancestor = (generations: number): Kinship => ({
  ...{ kind: 'ancestor', generations, side: 'maternal', grandparentBranches: 8 },
})
const plain = { branch: null, legendary: false }

describe('kinship phrases', () => {
  it('test_an_ancestor_is_named_with_the_grandparent_they_come_through', () => {
    const branch = 'mothersMother'
    const kinship = view(ancestor(10), '9.º abuelo')

    expect(kinshipSentence(kinship, { branch, legendary: false }, 'es')).toEqual({
      key: 'relation.isThrough.mothersMother',
      params: { kinship: '9.º abuelo' },
    })
    expect(kinshipSentence(kinship, { branch, legendary: true }, 'es').key).toBe(
      'relation.wouldBeThrough.mothersMother'
    )
    expect(kinshipSentence(view(ancestor(2)), { branch, legendary: false }, 'es').key).toBe(
      'relation.grandparent.mothersMother'
    )
    expect(kinshipSentence(view(ancestor(1)), plain, 'es').key).toBe('relation.is')
  })

  it('test_a_partner_is_told_by_the_children_never_by_a_marriage', () => {
    const partner = { es: 'bisabuelo', en: 'great-grandfather' }
    const sentence = (tie: PartnerTie) =>
      kinshipSentence(view({ kind: 'spouse' }, 'esposa', tie), plain, 'es')

    expect(sentence({ hadChildren: true, partner })).toEqual({
      key: 'relation.hadChildrenWith',
      params: { kinship: 'bisabuelo' },
    })
    expect(sentence({ hadChildren: true, partner: null }).key).toBe('relation.hadChildrenWithYou')
    expect(sentence({ hadChildren: false, partner }).key).toBe('relation.partnerOf')
    expect(sentence({ hadChildren: false, partner: null }).key).toBe('relation.partnerOfYou')
  })

  it('test_somebody_without_a_known_relationship_is_told_so', () => {
    expect(kinshipSentence(view({ kind: 'unrelated' }), plain, 'es').key).toBe('relation.none')
    expect(shortKinship(view({ kind: 'unrelated' }), 'es').key).toBe('relation.short.none')
    expect(shortKinship(view({ kind: 'self' }), 'es').key).toBe('relation.short.self')
    expect(shortKinship(view({ kind: 'sibling', half: false }, 'hermano'), 'es')).toEqual({
      key: 'relation.short.is',
      params: { kinship: 'hermano' },
    })
  })
})
