import type { Refusal } from './refusal'
import { refusedNotePhrase } from './refused_note_phrase'

describe('refusedNotePhrase', () => {
  it.each<[Refusal, string]>([
    [{ kind: 'offline' }, 'noAnswer'],
    [{ kind: 'full' }, 'full'],
    [{ kind: 'invalid' }, 'invalid'],
    [{ kind: 'failed' }, 'failed'],
    [{ kind: 'rejected' }, 'failed'],
    [{ kind: 'keeperOnly' }, 'failed'],
  ])('test_each_refusal_has_its_words: %o', (refusal, key) => {
    expect(refusedNotePhrase(refusal, 'es', true)).toEqual({
      key: `note.refused.${key}`,
      params: {},
    })
  })

  it('test_only_a_note_that_never_left_the_device_says_that_it_did_not_go', () => {
    expect(refusedNotePhrase({ kind: 'offline' }, 'es', false).key).toBe('note.refused.offline')
    expect(refusedNotePhrase({ kind: 'failed' }, 'es', false).key).toBe('note.refused.failed')
  })

  it('test_too_many_notes_say_how_long_to_wait', () => {
    expect(refusedNotePhrase({ kind: 'tooMany', retryAfterSeconds: 1800 }, 'es', true)).toEqual({
      key: 'note.refused.tooManyMinutes.other',
      params: { count: '30' },
    })
  })
})
