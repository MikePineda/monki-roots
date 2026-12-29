import type { HttpTestingController } from '@angular/common/http/testing'
import { signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import type { FeedbackEntry, FeedbackState, VisitorRecord } from '@monkiroots/shared'
import { refusal, route, settled, visitWithServer } from '../../../testing/visitor-requests'
import { TreeGate } from '../tree/tree_gate'
import { KeeperInbox } from './keeper_inbox'

const visitor: VisitorRecord = {
  ...{ id: 3, invitationId: 4, name: 'Tavrik Glimworth', side: 'paternal' },
  identity: { kind: 'person', personId: 'uncle' },
  ...{ createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z' },
}
const note = (id: number, state: FeedbackState = 'new'): FeedbackEntry => ({
  ...{ id, state, personId: 'dad', page: null, text: `Nota ${id}` },
  ...{ createdAt: '2026-12-01T10:00:00.000Z', visitor: null },
})
const notesPage = (feedback: FeedbackEntry[], page: number, total: number) => ({
  ...{ feedback, page, perPage: 50, total },
})
const fifty = (from: number, state: FeedbackState) =>
  Array.from({ length: 50 }, (_, at) => note(from + at, state))

describe('KeeperInbox', () => {
  let server: HttpTestingController
  let inbox: KeeperInbox
  const keeperOf = signal<string | null>('glim')
  const timesClosed = signal(0)
  /** As the gate does: the tree is closed here, and then perhaps opened again by its keeper. */
  const lock = () => {
    keeperOf.set(null)
    timesClosed.update((times) => times + 1)
  }

  beforeEach(() => {
    keeperOf.set('glim')
    const gate = { keeperOf, timesClosed, isKeeper: () => keeperOf() !== null }
    server = visitWithServer([{ provide: TreeGate, useValue: gate }])
    inbox = TestBed.inject(KeeperInbox)
  })

  afterEach(() => server.verify())

  it('test_whoever_does_not_keep_the_tree_asks_the_server_nothing', async () => {
    keeperOf.set(null)
    const all = await Promise.all([
      inbox.visitors('glim'),
      inbox.notes('glim'),
      inbox.countNew('glim'),
      inbox.mark('glim', note(1), 'seen'),
      inbox.eraseNote('glim', note(1)),
      inbox.eraseVisitor('glim', 3),
    ])

    expect(all).toEqual(Array(6).fill({ kind: 'keeperOnly' }))
    expect(inbox.isKeeper()).toBe(false)
    server.expectNone(() => true)
  })

  it('test_keeping_one_tree_is_not_keeping_another', async () => {
    expect(await inbox.notes('other')).toEqual({ kind: 'keeperOnly' })
    expect(inbox.isKeeper()).toBe(true)
  })

  it('test_the_visitors_are_read_page_by_page', async () => {
    const first = inbox.visitors('glim')
    server
      .expectOne(`${route('/visitors')}?page=1`)
      .flush({ visitors: [visitor], page: 1, perPage: 50, total: 51 })
    const second = inbox.visitors('glim', 2)
    server
      .expectOne(`${route('/visitors')}?page=2`)
      .flush({ visitors: [], page: 2, perPage: 50, total: 51 })

    expect(await first).toEqual({
      ...{ kind: 'visitors', visitors: [visitor] },
      ...{ page: 1, perPage: 50, total: 51 },
    })
    expect(await second).toMatchObject({ kind: 'visitors', visitors: [], page: 2 })
  })

  it('test_the_notes_are_read_page_by_page_with_their_state_and_their_sender', async () => {
    const withSender = { ...note(2, 'seen'), visitor }
    const read = inbox.notes('glim', 2)
    server.expectOne(`${route('/feedback')}?page=2`).flush(notesPage([withSender], 2, 51))

    expect(await read).toEqual({ kind: 'notes', ...notesPage([withSender], 2, 51) })
  })

  it('test_a_session_that_came_by_a_link_is_told_so_by_the_server_too', async () => {
    const read = inbox.notes('glim')
    server.expectOne(`${route('/feedback')}?page=1`).flush(...refusal(403, 'E_KEEPER_ONLY'))

    expect(await read).toEqual({ kind: 'keeperOnly' })
  })

  it('test_the_new_notes_are_counted_across_the_pages', async () => {
    expect(inbox.newNotes('glim')).toBeNull()
    const counted = inbox.countNew('glim')
    server.expectOne(`${route('/feedback')}?page=1`).flush(notesPage(fifty(1, 'new'), 1, 120))
    await settled()
    server.expectOne(`${route('/feedback')}?page=2`).flush(notesPage(fifty(51, 'seen'), 2, 120))
    await settled()
    const last = [note(101), note(102, 'done'), ...fifty(103, 'new').slice(0, 18)]
    server.expectOne(`${route('/feedback')}?page=3`).flush(notesPage(last, 3, 120))

    expect(await counted).toEqual({ kind: 'counted', count: 69, isWhole: true })
    expect(inbox.newNotes('glim')).toBe(69)
    expect(inbox.newNotes('other')).toBeNull()
  })

  it('test_the_count_does_not_outlive_a_lock', async () => {
    const counted = inbox.countNew('glim')
    server.expectOne(`${route('/feedback')}?page=1`).flush(notesPage([note(1), note(2)], 1, 2))
    await counted
    expect(inbox.newNotes('glim')).toBe(2)

    lock()
    expect(inbox.newNotes('glim')).toBeNull()
    // Opened again with the passphrase: nothing of before is shown until it is counted again.
    keeperOf.set('glim')
    expect(inbox.newNotes('glim')).toBeNull()
    const again = inbox.countNew('glim')
    server.expectOne(`${route('/feedback')}?page=1`).flush(notesPage([note(3)], 1, 1))
    await again
    expect(inbox.newNotes('glim')).toBe(1)
  })

  it('test_a_tree_without_notes_has_none_that_are_new', async () => {
    const counted = inbox.countNew('glim')
    server.expectOne(`${route('/feedback')}?page=1`).flush(notesPage([], 1, 0))

    expect(await counted).toEqual({ kind: 'counted', count: 0, isWhole: true })
  })

  it('test_counting_stops_after_ten_pages_and_says_that_there_are_more', async () => {
    const counted = inbox.countNew('glim')
    for (let page = 1; page <= 10; page++) {
      server
        .expectOne(`${route('/feedback')}?page=${page}`)
        .flush(notesPage(fifty(page * 50, 'new'), page, 5000))
      await settled()
    }

    expect(await counted).toEqual({ kind: 'counted', count: 500, isWhole: false })
  })

  it('test_a_count_that_could_not_be_finished_is_no_count', async () => {
    const counted = inbox.countNew('glim')
    server.expectOne(`${route('/feedback')}?page=1`).flush(notesPage(fifty(1, 'new'), 1, 120))
    await settled()
    server.expectOne(`${route('/feedback')}?page=2`).error(new ProgressEvent('error'))

    expect(await counted).toEqual({ kind: 'offline' })
    expect(inbox.newNotes('glim')).toBeNull()
  })

  const countThree = async () => {
    const counted = inbox.countNew('glim')
    server
      .expectOne(`${route('/feedback')}?page=1`)
      .flush(notesPage([note(1), note(2), note(3), note(4, 'seen')], 1, 4))
    await counted
  }

  it('test_marking_a_note_changes_its_state_and_the_count_of_new_ones', async () => {
    await countThree()
    const marked = inbox.mark('glim', note(1), 'seen')
    const request = server.expectOne(route('/feedback/1'))
    request.flush(note(1, 'seen'))

    expect([request.request.method, request.request.body]).toEqual(['PATCH', { state: 'seen' }])
    expect(await marked).toEqual({ kind: 'marked', note: note(1, 'seen') })
    expect(inbox.newNotes('glim')).toBe(2)

    // From seen to done nothing new changes; back to new there is one more.
    const done = inbox.mark('glim', note(1, 'seen'), 'done')
    server.expectOne(route('/feedback/1')).flush(note(1, 'done'))
    await done
    expect(inbox.newNotes('glim')).toBe(2)
    const again = inbox.mark('glim', note(4, 'seen'), 'new')
    server.expectOne(route('/feedback/4')).flush(note(4))
    await again
    expect(inbox.newNotes('glim')).toBe(3)
  })

  it('test_a_mark_that_failed_changes_no_count', async () => {
    await countThree()
    const marked = inbox.mark('glim', note(1), 'done')
    server.expectOne(route('/feedback/1')).flush(...refusal(404, 'E_FEEDBACK_NOT_FOUND'))

    expect(await marked).toEqual({ kind: 'gone' })
    expect(inbox.newNotes('glim')).toBe(3)
  })

  it('test_erasing_a_note_takes_it_from_the_count_when_it_was_new', async () => {
    await countThree()
    const erased = inbox.eraseNote('glim', note(2))
    const request = server.expectOne(route('/feedback/2'))
    request.flush(null, { status: 204, statusText: 'No Content' })

    expect(request.request.method).toBe('DELETE')
    expect(request.request.headers.get('Content-Type')).toBe('application/json')
    expect(await erased).toEqual({ kind: 'erased' })
    expect(inbox.newNotes('glim')).toBe(2)

    const seen = inbox.eraseNote('glim', note(4, 'seen'))
    server.expectOne(route('/feedback/4')).flush(null, { status: 204, statusText: 'No Content' })
    await seen
    expect(inbox.newNotes('glim')).toBe(2)
  })

  it('test_erasing_a_visitor_erases_what_they_said_about_themselves', async () => {
    const erased = inbox.eraseVisitor('glim', 3)
    const request = server.expectOne(route('/visitors/3'))
    request.flush(null, { status: 204, statusText: 'No Content' })

    expect(request.request.method).toBe('DELETE')
    expect(request.request.headers.get('Content-Type')).toBe('application/json')
    expect(await erased).toEqual({ kind: 'erased' })
  })

  it('test_a_row_that_somebody_erased_before_is_gone', async () => {
    const [visitorGone, noteGone] = [
      inbox.eraseVisitor('glim', 3),
      inbox.eraseNote('glim', note(2)),
    ]
    server.expectOne(route('/visitors/3')).flush(...refusal(404, 'E_VISITOR_NOT_FOUND'))
    server.expectOne(route('/feedback/2')).flush(...refusal(404, 'E_FEEDBACK_NOT_FOUND'))

    expect(await visitorGone).toEqual({ kind: 'gone' })
    expect(await noteGone).toEqual({ kind: 'gone' })
  })
})
