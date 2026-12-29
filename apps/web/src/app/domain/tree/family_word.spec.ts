import type { KinshipView } from './kinship_view'
import { familyWord } from './family_word'

const father: KinshipView = {
  value: { kind: 'ancestorSibling', generations: 1 },
  label: { es: 'tío', en: 'uncle' },
  tie: null,
}
const stranger: KinshipView = {
  value: { kind: 'unrelated' },
  label: { es: 'sin parentesco', en: 'unrelated' },
  tie: null,
}
const partner: KinshipView = { ...stranger, tie: { hadChildren: true, partner: father.label } }

describe('familyWord', () => {
  it('test_a_relative_of_the_viewer_is_said_to_be_theirs', () => {
    const word = familyWord('parents', { gender: 'male', kinship: father }, 'es')

    expect(word).toEqual({ key: 'relation.short.is', params: { kinship: 'tío' } })
  })

  it.each([
    ['parents', 'male', 'person.word.parent.male'],
    ['parents', 'unknown', 'person.word.parent.unknown'],
    ['children', 'female', 'person.word.child.female'],
    ['coParents', 'female', 'person.word.coParent'],
  ] as const)(
    'test_somebody_the_viewer_does_not_descend_with_is_told_by_the_person: %s, %s',
    (group, gender, key) => {
      for (const kinship of [undefined, stranger, partner]) {
        expect(familyWord(group, { gender, kinship }, 'es')).toEqual({ key, params: {} })
      }
    }
  )

  it('test_what_sets_a_second_record_apart_comes_before_any_relation', () => {
    const word = familyWord(
      'parents',
      { gender: 'male', kinship: father, note: 'person.adoptive' },
      'es'
    )

    expect(word).toEqual({ key: 'person.adoptive', params: {} })
  })
})
