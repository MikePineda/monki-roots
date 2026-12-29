import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  FEEDBACK_PAGES,
  FEEDBACK_STATES,
  isFeedbackState,
  readFeedbackNote,
} from './feedback_note.ts'

test('test_a_note_is_a_text_perhaps_about_a_person_and_from_a_kind_of_page', () => {
  assert.deepEqual(readFeedbackNote({ text: ' Quimbo was born in  Fizz,\r\nnot in Quarzel. ' }), {
    personId: null,
    page: null,
    text: 'Quimbo was born in Fizz,\nnot in Quarzel.',
  })
  for (const page of FEEDBACK_PAGES) {
    assert.deepEqual(readFeedbackNote({ text: 'x', personId: 'p7', page }), {
      ...{ personId: 'p7', page, text: 'x' },
    })
  }
  assert.equal(FEEDBACK_PAGES.length, 14)
  assert.equal(new Set(FEEDBACK_PAGES).size, 14)
})

test('test_a_note_has_one_to_a_thousand_characters_of_plain_text', () => {
  assert.equal(readFeedbackNote({ text: 'x'.repeat(1000) })?.text.length, 1000)
  assert.equal(readFeedbackNote({ text: '<b>wrong</b>\u001B[2J' })?.text, 'bwrong/b[2J')
  for (const text of ['x'.repeat(1001), '', '   ', '<>', undefined, null, 7, ['x'], {}]) {
    assert.equal(readFeedbackNote({ text }), null)
  }
})

test('test_a_note_with_nothing_to_see_is_no_note', () => {
  for (const text of [
    '\u200B',
    '\u200B\n\u200D',
    '\u3164\u2800',
    '\u{E0041}',
    '\u0301',
    '\u2028\u2029',
  ]) {
    assert.equal(readFeedbackNote({ text }), null, JSON.stringify(text))
  }
  assert.equal(readFeedbackNote({ text: 'wr\u200Bong\u2028date\u202E' })?.text, 'wrong\ndate')
})

test('test_only_a_plain_object_is_a_note', () => {
  class Note {
    text = 'x'
  }
  assert.equal(readFeedbackNote({ text: 'x' })?.text, 'x')
  assert.equal(readFeedbackNote(Object.assign(Object.create(null), { text: 'x' }))?.text, 'x')
  for (const value of [
    new Note(),
    Object.create({ text: 'x' }),
    Object.assign([], { text: 'x' }),
    Object.assign(new Map(), { text: 'x' }),
  ]) {
    assert.equal(readFeedbackNote(value), null)
  }
})

test('test_what_is_not_a_note_is_refused', () => {
  for (const value of [undefined, null, 'x', [], [{ text: 'x' }]]) {
    assert.equal(readFeedbackNote(value), null)
  }
  for (const rest of [
    ...[{ page: 'admin' }, { page: 'Person' }, { page: 7 }, { page: '/t/glim/persona/p7' }],
    ...[{ personId: '' }, { personId: 7 }, { personId: ['p7'] }],
    ...[{ state: 'done' }, { name: 'Zelpha' }, { email: 'zelpha@example.com' }],
  ]) {
    assert.equal(readFeedbackNote({ text: 'x', ...rest }), null, JSON.stringify(rest))
  }
})

test('test_a_note_is_new_then_seen_then_done', () => {
  assert.deepEqual([...FEEDBACK_STATES], ['new', 'seen', 'done'])
  for (const state of FEEDBACK_STATES) assert.ok(isFeedbackState(state))
  for (const value of ['', 'NEW', 'open', 'toString', null, undefined, 0]) {
    assert.equal(isFeedbackState(value), false)
  }
})
