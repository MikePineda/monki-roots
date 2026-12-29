import type { HttpTestingController } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import type { FeedbackNote } from '@monkiroots/shared'
import { refusal, route, visitWithServer } from '../../../testing/visitor-requests'
import { FeedbackNotes } from './feedback_notes'

const receipt = { id: 9, createdAt: '2026-12-01T10:00:00.000Z' }
const aboutDad: FeedbackNote = { personId: 'dad', page: null, text: 'Nació en otro año.' }

describe('FeedbackNotes', () => {
  let server: HttpTestingController
  let notes: FeedbackNotes

  beforeEach(() => {
    server = visitWithServer()
    notes = TestBed.inject(FeedbackNotes)
  })

  afterEach(() => server.verify())

  it.each<[string, FeedbackNote]>([
    ['a person', aboutDad],
    ['a kind of page', { personId: null, page: 'timeline', text: 'Faltan años.' }],
    ['a person on a page', { personId: 'dad', page: 'person', text: 'Otro lugar.' }],
    ['the tree', { personId: null, page: null, text: 'Gracias por el árbol.' }],
  ])('test_a_note_about_%s_is_sent_as_it_is', async (_, note) => {
    const sent = notes.send('glim', note)
    const request = server.expectOne(route('/feedback'))
    request.flush(receipt, { status: 201, statusText: 'Created' })

    expect([request.request.method, request.request.body]).toEqual(['POST', note])
    expect(await sent).toEqual({ kind: 'sent', receipt })
    expect(notes.unsent('glim')).toBeNull()
  })

  it('test_the_text_goes_without_the_spaces_around_it_and_with_its_lines', async () => {
    void notes.send('glim', { ...aboutDad, text: '  Una línea.\n  Otra.\n\n' })
    const request = server.expectOne(route('/feedback'))
    request.flush(receipt)

    expect(request.request.body).toEqual({ ...aboutDad, text: 'Una línea.\n  Otra.' })
  })

  it('test_a_note_without_text_is_not_sent', async () => {
    expect(await notes.send('glim', { ...aboutDad, text: ' \n ' })).toEqual({ kind: 'invalid' })

    server.expectNone(() => true)
    expect(notes.unsent('glim')).toBeNull()
  })

  it.each([
    [
      'too many in an hour',
      refusal(429, 'E_TOO_MANY_FEEDBACK', 1200),
      { kind: 'tooMany', retryAfterSeconds: 1200 },
    ],
    ['a tree whose notes are full', refusal(409, 'E_TREE_FEEDBACK_FULL'), { kind: 'full' }],
    ['a text the server cannot keep', refusal(422, 'E_INVALID_FEEDBACK'), { kind: 'invalid' }],
    ['a server that fails', refusal(500, 'E_ANYTHING'), { kind: 'failed' }],
  ])('test_%s_keeps_the_text_for_another_try', async (_, answer, result) => {
    const sent = notes.send('glim', aboutDad)
    server.expectOne(route('/feedback')).flush(...answer)

    expect(await sent).toEqual(result)
    expect(notes.unsent('glim')).toEqual(aboutDad)
    expect(notes.unsent('other')).toBeNull()
  })

  it('test_without_a_connection_the_note_waits_for_whoever_tries_again', async () => {
    const first = notes.send('glim', aboutDad)
    server.expectOne(route('/feedback')).error(new ProgressEvent('error'))
    expect(await first).toEqual({ kind: 'offline' })
    // Nothing goes by itself: a note is sent when somebody presses.
    window.dispatchEvent(new Event('online'))
    server.expectNone(() => true)

    const again = notes.send('glim', notes.unsent('glim')!)
    server.expectOne(route('/feedback')).flush(receipt)
    expect(await again).toEqual({ kind: 'sent', receipt })
    expect(notes.unsent('glim')).toBeNull()
  })

  it('test_a_tree_that_is_no_longer_open_here_keeps_nothing_typed_in_it', async () => {
    const sent = notes.send('glim', aboutDad)
    server.expectOne(route('/feedback')).flush(...refusal(404, 'E_TREE_NOT_FOUND'))

    expect(await sent).toEqual({ kind: 'locked' })
    expect(notes.unsent('glim')).toBeNull()
  })

  it('test_whoever_wrote_a_note_can_give_up_on_it', async () => {
    const sent = notes.send('glim', aboutDad)
    server.expectOne(route('/feedback')).error(new ProgressEvent('error'))
    await sent
    notes.discard('glim')

    expect(notes.unsent('glim')).toBeNull()
  })
})
