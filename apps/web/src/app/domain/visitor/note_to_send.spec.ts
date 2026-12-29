import { FEEDBACK_TEXT_MAX, readFeedbackNote, type FeedbackNote } from '@monkiroots/shared'
import { noteToSend } from './note_to_send'

const about = { personId: 'dad', page: 'person' } as const
const note = (text: string): FeedbackNote => ({ ...about, text })

describe('a note before it leaves', () => {
  it('test_its_text_goes_with_its_lines_and_without_the_spaces_around_them', () => {
    expect(noteToSend(note('  Una línea. \n  Otra.\n\n'))).toEqual({
      kind: 'ready',
      note: { ...about, text: 'Una línea.\nOtra.' },
    })
  })

  it('test_what_nobody_sees_is_not_sent', () => {
    expect(noteToSend(note('Na\u200bció\u202e en otro\u00a0año\ufe0f.'))).toEqual({
      kind: 'ready',
      note: { ...about, text: 'Nació en otro año.' },
    })
  })

  it.each(['', ' \n ', '\u200b\u200d\u2060', '\u2800', '<>'])(
    'test_a_text_with_nothing_to_see_in_it_is_empty: %j',
    (text) => {
      expect(noteToSend(note(text))).toEqual({ kind: 'empty' })
    }
  )

  it('test_a_text_longer_than_the_server_takes_is_too_long', () => {
    expect(noteToSend(note('x'.repeat(FEEDBACK_TEXT_MAX))).kind).toBe('ready')
    expect(noteToSend(note('x'.repeat(FEEDBACK_TEXT_MAX + 1)))).toEqual({ kind: 'tooLong' })
    // Counted once it is clean: what nobody sees takes no room.
    expect(noteToSend(note(`${'x'.repeat(FEEDBACK_TEXT_MAX)}\u200b `)).kind).toBe('ready')
  })

  it.each([
    { personId: null, page: null },
    { personId: 'dad', page: null },
    { personId: null, page: 'timeline' as const },
  ])('test_what_it_is_about_goes_as_it_is: %j', (subject) => {
    expect(noteToSend({ ...subject, text: 'Falta alguien.' })).toEqual({
      kind: 'ready',
      note: { ...subject, text: 'Falta alguien.' },
    })
  })

  it('test_what_is_ready_is_what_the_server_would_keep', () => {
    const ready = noteToSend(note(' <i>Una</i>\u200b  nota \r\n\r\n\r\n con   líneas '))

    expect(ready.kind).toBe('ready')
    if (ready.kind === 'ready') expect(readFeedbackNote({ ...ready.note })).toEqual(ready.note)
  })
})
