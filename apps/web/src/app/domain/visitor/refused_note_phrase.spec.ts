import type { Refusal } from './refusal'
import { refusedNotePhrase } from './refused_note_phrase'

describe('refusedNotePhrase', () => {
  it.each<[Refusal, string]>([
    [{ kind: 'offline' }, 'offline'],
    [{ kind: 'full' }, 'full'],
    [{ kind: 'invalid' }, 'invalid'],
    [{ kind: 'failed' }, 'failed'],
    [{ kind: 'rejected' }, 'failed'],
    [{ kind: 'keeperOnly' }, 'failed'],
  ])('test_each_refusal_has_its_words: %o', (refusal, key) => {
    expect(refusedNotePhrase(refusal, 'es')).toEqual({ key: `note.refused.${key}`, params: {} })
  })

  it('test_too_many_notes_say_how_long_to_wait', () => {
    expect(refusedNotePhrase({ kind: 'tooMany', retryAfterSeconds: 1800 }, 'es')).toEqual({
      key: 'note.refused.tooManyMinutes.other',
      params: { count: '30' },
    })
  })
})
