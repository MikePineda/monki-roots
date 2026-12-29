import { FEEDBACK_TEXT_MAX } from '@monkiroots/shared'
import { noteLength } from './note_length'
import { noteToSend } from './note_to_send'

describe('noteLength', () => {
  it.each([
    ['', 0],
    ['  \n ', 0],
    ['\u200b\u2800', 0],
    [' Nació  en 1930. ', 14],
    ['ñandú', 5],
    ['👵👴', 2],
  ])('test_only_what_the_server_would_keep_counts: %j', (text, length) => {
    expect(noteLength(text)).toBe(length)
  })

  it.each([0, 1, 9000])('test_it_agrees_with_what_may_be_sent: %i too many', (over) => {
    const text = 'ñ'.repeat(FEEDBACK_TEXT_MAX + over)
    expect(noteLength(text)).toBe(FEEDBACK_TEXT_MAX + over)
    const { kind } = noteToSend({ personId: null, page: null, text })
    expect(kind).toBe(over === 0 ? 'ready' : 'tooLong')
  })
})
