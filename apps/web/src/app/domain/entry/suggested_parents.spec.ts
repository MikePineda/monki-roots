import type { ParentSuggestion } from '../visitor/parent_suggestions'
import { kinOf, otherKinOf, parentsGroups, suggestionPressed } from './suggested_parents'

const ref = (id: string) => ({ id, name: id, gender: 'unknown' as const, living: true })
const suggestion = (
  kind: ParentSuggestion['kind'],
  rest: Partial<ParentSuggestion> = {}
): ParentSuggestion => ({
  ...{ kind, person: ref('zorbel'), partner: null, beside: [], children: [], onSide: false },
  ...{ viewer: null, asks: null, parentOrGrandparent: null, said: ['father'], ...rest },
})
const asks = (steps: 1 | 2) => ({
  ...{ kind: 'descendant' as const, personId: 'zorbel', steps, line: null, partnerId: null },
})
const viewer = { personId: 'zorbel', line: ['father'] as const, partnerId: null }

describe('parentsGroups', () => {
  it('test_each_kind_stands_under_its_question_and_an_empty_one_is_not_asked', () => {
    const groups = parentsGroups([
      ...[suggestion('couple'), suggestion('father'), suggestion('grandparents')],
      suggestion('couple'),
    ])

    expect(groups.map(({ question, suggestions }) => [question, suggestions.length])).toEqual([
      ['couples', 2],
      ['father', 1],
      ['grandparents', 1],
    ])
    expect(parentsGroups([])).toEqual([])
  })

  it.each([
    [['mother', 'mother'], 'mother'],
    [['father', 'mother'], 'parent'],
    [['parent'], 'parent'],
  ] as const)('test_one_parent_is_asked_about_by_what_all_of_them_are: %s', (kinds, question) => {
    expect(parentsGroups(kinds.map((kind) => suggestion(kind)))[0].question).toBe(question)
  })
})

describe('suggestionPressed', () => {
  it('test_a_suggestion_with_its_viewer_is_whole', () => {
    expect(suggestionPressed(suggestion('father', { viewer }))).toEqual({ kind: 'whole', viewer })
  })

  it('test_a_parent_who_is_asked_about_comes_alone_even_from_a_couple', () => {
    const pressed = suggestion('couple', { partner: ref('mirvela'), asks: asks(1) })

    expect(suggestionPressed(pressed)).toEqual({
      ...{ kind: 'asked', personId: 'zorbel', steps: [1], partnerId: null },
    })
  })

  it('test_grandparents_pressed_together_are_asked_only_through_whom', () => {
    const pressed = suggestion('grandparents', { partner: ref('mirvela'), asks: asks(2) })

    expect(suggestionPressed(pressed)).toMatchObject({ steps: [2], partnerId: 'mirvela' })
  })

  it('test_somebody_of_either_generation_is_asked_about_as_a_parent_and_as_a_grandparent', () => {
    const either = { parent: viewer, grandparent: asks(2) }

    expect(suggestionPressed(suggestion('father', { parentOrGrandparent: either }))).toMatchObject({
      kind: 'asked',
      steps: [1, 2],
    })
  })
})

describe('what somebody is to a visitor', () => {
  it('test_the_other_parent_is_as_far_and_of_the_other_kind', () => {
    expect(kinOf(3, 'mother')).toBe('greatGrandmother')
    expect(otherKinOf(['father'])).toBe('mother')
    expect(otherKinOf(['father', 'mother'])).toBe('grandfather')
  })
})
