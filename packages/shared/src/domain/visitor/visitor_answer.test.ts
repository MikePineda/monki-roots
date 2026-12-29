import assert from 'node:assert/strict'
import { test } from 'node:test'
import { personsOfVisitor, readVisitorAnswer, VISITOR_SIDES } from './visitor_answer.ts'

const person = { kind: 'person', personId: 'p7' } as const

test('test_a_visitor_says_a_name_a_side_and_who_they_are', () => {
  assert.deepEqual([...VISITOR_SIDES], ['paternal', 'maternal', 'both', 'unknown'])
  for (const side of [...VISITOR_SIDES, null]) {
    assert.deepEqual(readVisitorAnswer({ name: ' Zelpha  Glimworth ', side, identity: person }), {
      name: 'Zelpha Glimworth',
      side,
      identity: person,
    })
  }
})

test('test_a_name_and_a_side_may_be_left_out', () => {
  const nothing = { name: null, side: null, identity: person }
  assert.deepEqual(readVisitorAnswer({ identity: person }), nothing)
  assert.deepEqual(readVisitorAnswer({ name: '   ', side: undefined, identity: person }), nothing)
})

test('test_a_name_is_kept_as_plain_text_of_at_most_120_characters', () => {
  const named = (name: unknown) => readVisitorAnswer({ name, identity: person })
  assert.equal(named('<b>Zelpha</b>\u001B[2J')?.name, 'bZelpha/b[2J')
  assert.equal(named('x'.repeat(120))?.name, 'x'.repeat(120))
  for (const name of ['x'.repeat(121), 7, ['Zelpha'], {}, true]) assert.equal(named(name), null)
})

test('test_a_name_or_a_note_with_nothing_to_see_is_none', () => {
  const named = (name: unknown) => readVisitorAnswer({ name, identity: person })
  for (const name of [
    '\u200B',
    '\u200B \u200D',
    '\u3164',
    '\u{E0041}\u{E0042}',
    '\u0301',
    '\u2028',
  ]) {
    assert.deepEqual(
      named(name),
      { name: null, side: null, identity: person },
      JSON.stringify(name)
    )
    const other = readVisitorAnswer({ identity: { kind: 'other', note: name } })
    assert.deepEqual(other?.identity, { kind: 'other', personId: null, note: null })
  }
  // And what is seen is kept without what is not.
  assert.equal(named('Zel\u200Bpha\u202E \u{E0041}Glimworth\u2028')?.name, 'Zelpha Glimworth')
  assert.equal(
    named(`Zelpha${'\u0301'.repeat(100)}`)?.name,
    `Zelpha${'\u0301'.repeat(4)}`.normalize('NFC')
  )
})

test('test_only_a_plain_object_is_an_answer_or_says_who_somebody_is', () => {
  // What a request carries is a plain object. Anything else may answer for keys it does not have.
  class Answer {
    identity = person
  }
  class Identity {
    kind = 'person'
    personId = 'p7'
  }
  assert.deepEqual(readVisitorAnswer({ identity: person })?.identity, person)
  assert.deepEqual(
    readVisitorAnswer(Object.assign(Object.create(null), { identity: person }))?.identity,
    person
  )
  for (const value of [
    new Answer(),
    Object.create({ identity: person }),
    Object.assign([], { identity: person }),
    Object.assign(new Map(), { identity: person }),
  ]) {
    assert.equal(readVisitorAnswer(value), null)
  }
  for (const identity of [
    new Identity(),
    Object.create(person),
    Object.assign([], person),
    Object.assign(Object.create({ kind: 'person' }), { personId: 'p7' }),
  ]) {
    assert.equal(readVisitorAnswer({ identity }), null)
  }
})

test('test_a_visitor_is_a_person_of_the_tree', () => {
  assert.deepEqual(personsOfVisitor(person), ['p7'])
})

test('test_a_visitor_descends_from_a_person_of_the_tree_through_one_to_three_steps', () => {
  for (const through of ['m', 'f', 'mf', 'fmm']) {
    for (const partner of [null, 'p9']) {
      const identity = { kind: 'descendant', ancestor: 'p7', through, partner } as const
      assert.deepEqual(readVisitorAnswer({ identity })?.identity, identity)
      assert.deepEqual(personsOfVisitor(identity), partner === null ? ['p7'] : ['p7', 'p9'])
    }
  }
  const unsaid = readVisitorAnswer({
    identity: { kind: 'descendant', ancestor: 'p7', through: 'm' },
  })
  assert.equal(unsaid?.identity.kind === 'descendant' && unsaid.identity.partner, null)
})

test('test_a_visitor_is_another_relation_perhaps_close_to_somebody_in_their_words', () => {
  const read = (identity: unknown) => readVisitorAnswer({ identity })?.identity
  assert.deepEqual(read({ kind: 'other' }), { kind: 'other', personId: null, note: null })
  assert.deepEqual(read({ kind: 'other', personId: 'p7', note: ' a  friend of <i>Quimbo</i> ' }), {
    kind: 'other',
    personId: 'p7',
    note: 'a friend of iQuimbo/i',
  })
  assert.deepEqual(read({ kind: 'other', note: '' }), { kind: 'other', personId: null, note: null })
  assert.equal(read({ kind: 'other', note: 'x'.repeat(280) })?.kind, 'other')
  assert.equal(read({ kind: 'other', note: 'x'.repeat(281) }), undefined)
  assert.deepEqual(personsOfVisitor({ kind: 'other', personId: null, note: null }), [])
  assert.deepEqual(personsOfVisitor({ kind: 'other', personId: 'p7', note: null }), ['p7'])
})

for (const identity of [
  ...[undefined, null, 'p7', 7, [], [person], {}, { personId: 'p7' }, { kind: 'owner' }],
  ...[{ kind: 'person' }, { kind: 'person', personId: '' }, { kind: 'person', personId: 7 }],
  { kind: 'person', personId: ['p7'] },
  // Exactly one of the three: nothing of another kind beside it.
  { kind: 'person', personId: 'p7', note: 'a friend' },
  { kind: 'person', personId: 'p7', ancestor: 'p8', through: 'm' },
  { kind: 'other', ancestor: 'p8' },
  { kind: 'descendant', ancestor: 'p7', through: 'm', personId: 'p7' },
  ...['', 'x', 'mfmf', 'M', 'm f', 7, ['m'], null, undefined].map((through) => ({
    ...{ kind: 'descendant', ancestor: 'p7', through },
  })),
  { kind: 'descendant', through: 'm' },
  { kind: 'descendant', ancestor: '', through: 'm' },
  ...['', 7, ['p9'], 'p7'].map((partner) => ({
    ...{ kind: 'descendant', ancestor: 'p7', through: 'm', partner },
  })),
  ...[
    { kind: 'other', personId: '' },
    { kind: 'other', personId: 7 },
    { kind: 'other', note: 7 },
  ],
]) {
  test(`test_who_says_none_of_the_three_says_nothing: ${JSON.stringify(identity)}`, () => {
    assert.equal(readVisitorAnswer({ name: 'Zelpha', identity }), null)
  })
}

test('test_an_answer_with_anything_else_in_it_is_no_answer', () => {
  for (const value of [undefined, null, 'Zelpha', [], { name: 'Zelpha' }]) {
    assert.equal(readVisitorAnswer(value), null)
  }
  assert.equal(readVisitorAnswer({ identity: person, side: 'left' }), null)
  assert.equal(readVisitorAnswer({ identity: person, side: 7 }), null)
  assert.equal(readVisitorAnswer({ identity: person, email: 'zelpha@example.com' }), null)
  assert.equal(
    readVisitorAnswer(JSON.parse('{"identity":{"kind":"person","personId":"p7"},"__proto__":{}}')),
    null
  )
})
