import type { HttpTestingController } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import type { VisitorAnswer, VisitorRecord } from '@monkiroots/shared'
import { refusal, route, settled, visitWithServer } from '../../../testing/visitor-requests'
import { TAB_TURNS, type TabTurns } from './tab_turns'
import { VisitorAnswers } from './visitor_answers'
import { waitingAnswerKey, WaitingAnswers } from './waiting_answers'

const uncle: VisitorAnswer = {
  ...{ name: 'Tavrik Glimworth', side: 'paternal' },
  identity: { kind: 'person', personId: 'uncle' },
}
const cousin: VisitorAnswer = {
  ...{ name: 'Tavrik Glimworth', side: 'paternal' },
  identity: { kind: 'descendant', ancestor: 'grandpa', through: 'ff', partner: 'grandma' },
}
const recorded = (answer: VisitorAnswer): VisitorRecord => ({
  ...answer,
  ...{ id: 3, invitationId: 4 },
  ...{ createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z' },
})

describe('VisitorAnswers', () => {
  let server: HttpTestingController
  let answers: VisitorAnswers
  /** The names under which the tabs took turns. */
  let turns: string[]

  /** A page load on the same device. */
  const visit = () => {
    const oneAtATime: TabTurns = (name, work) => {
      turns.push(name)
      return work()
    }
    server = visitWithServer([{ provide: TAB_TURNS, useValue: oneAtATime }])
    answers = TestBed.inject(VisitorAnswers)
  }
  const waiting = () => localStorage.getItem(waitingAnswerKey('glim'))
  /** The one request on its way, once what was started got that far. */
  const sent = async () => {
    await settled()
    return server.expectOne(route('/visitor'))
  }
  const noConnection = async () => (await sent()).error(new ProgressEvent('error'))

  beforeEach(() => {
    localStorage.clear()
    turns = []
    visit()
  })

  afterEach(() => server.verify())

  it('test_an_answer_is_sent_and_then_no_longer_waits', async () => {
    const said = answers.say('glim', uncle)
    expect(JSON.parse(waiting()!)).toEqual(uncle)
    const request = await sent()
    request.flush(recorded(uncle))

    expect([request.request.method, request.request.body]).toEqual(['PUT', uncle])
    expect(await said).toEqual({ kind: 'sent', visitor: recorded(uncle) })
    expect(waiting()).toBeNull()
    expect(answers.waiting('glim')).toBeNull()
  })

  it('test_without_a_connection_the_answer_stays_on_the_device', async () => {
    const said = answers.say('glim', uncle)
    await noConnection()

    expect(await said).toEqual({ kind: 'waiting', why: { kind: 'offline' } })
    expect(answers.waiting('glim')).toEqual(uncle)
  })

  it('test_it_is_sent_at_the_next_start_once_and_nobody_is_asked_again', async () => {
    const said = answers.say('glim', uncle)
    await noConnection()
    await said

    // The app was closed and opened again; the gate found the tree open.
    visit()
    const [first, again] = [answers.sendWaiting('glim'), answers.sendWaiting('glim')]
    const request = await sent()
    request.flush(recorded(uncle))

    expect(request.request.body).toEqual(uncle)
    expect(await first).toEqual({ kind: 'sent', visitor: recorded(uncle) })
    expect(await again).toEqual({ kind: 'nothing' })
    expect(waiting()).toBeNull()
    // And at the start after that there is nothing to send.
    visit()
    expect(await answers.sendWaiting('glim')).toEqual({ kind: 'nothing' })
  })

  it('test_it_is_sent_when_the_connection_comes_back', async () => {
    const said = answers.say('glim', uncle)
    await noConnection()
    await said

    window.dispatchEvent(new Event('online'))
    ;(await sent()).flush(recorded(uncle))
    await settled()

    expect(waiting()).toBeNull()
  })

  it('test_a_start_with_nothing_waiting_asks_nothing', async () => {
    expect(await answers.sendWaiting('glim')).toEqual({ kind: 'nothing' })
    window.dispatchEvent(new Event('online'))
    await settled()

    server.expectNone(() => true)
  })

  it('test_two_answers_never_travel_at_once_and_the_last_one_arrives_last', async () => {
    const first = answers.say('glim', uncle)
    const one = await sent()
    // Said while the first is on its way.
    const second = answers.say('glim', cousin)
    await settled()
    server.expectNone(() => true)
    one.flush(recorded(uncle))
    const two = await sent()
    two.flush(recorded(cousin))

    expect([one.request.body, two.request.body]).toEqual([uncle, cousin])
    expect(await first).toEqual({ kind: 'sent', visitor: recorded(cousin) })
    expect(await second).toEqual({ kind: 'sent', visitor: recorded(cousin) })
    expect(waiting()).toBeNull()
  })

  it('test_an_answer_said_before_the_first_left_is_the_only_one_sent', async () => {
    const [first, second] = [answers.say('glim', uncle), answers.say('glim', cousin)]
    const request = await sent()
    request.flush(recorded(cousin))

    expect(request.request.body).toEqual(cousin)
    expect(await first).toEqual({ kind: 'sent', visitor: recorded(cousin) })
    expect(await second).toEqual({ kind: 'sent', visitor: recorded(cousin) })
    await settled()
  })

  it('test_an_answer_that_failed_does_not_come_back_over_a_newer_one', async () => {
    const first = answers.say('glim', uncle)
    await noConnection()
    await first
    const second = answers.say('glim', cousin)
    const request = await sent()
    request.flush(recorded(cousin))

    expect(request.request.body).toEqual(cousin)
    expect(await second).toMatchObject({ kind: 'sent' })
    window.dispatchEvent(new Event('online'))
    await settled()
    server.expectNone(() => true)
  })

  it('test_a_newer_answer_survives_the_older_one_arriving', async () => {
    const first = answers.say('glim', uncle)
    const one = await sent()
    // The newer one finds no connection: it is still the one that waits.
    const second = answers.say('glim', cousin)
    one.flush(recorded(uncle))
    await noConnection()

    expect(await first).toEqual({ kind: 'waiting', why: { kind: 'offline' } })
    // Tried once: saying it did not send it a second time right behind the failure.
    expect(await second).toEqual({ kind: 'waiting', why: { kind: 'offline' } })
    expect(answers.waiting('glim')).toEqual(cousin)
  })

  it.each([
    ['too many changes', refusal(429, 'E_TOO_MANY_VISITOR_CHANGES', 900), 'tooMany'],
    ['a server that fails', refusal(500, 'E_ANYTHING'), 'failed'],
    // Until whoever keeps the tree erases some: the answer is not lost meanwhile.
    ['a tree that holds as many visitors as it may', refusal(409, 'E_TREE_VISITORS_FULL'), 'full'],
  ])('test_%s_keeps_the_answer_waiting', async (_, answer, kind) => {
    const said = answers.say('glim', uncle)
    ;(await sent()).flush(...answer)

    expect(await said).toMatchObject({ kind: 'waiting', why: { kind } })
    expect(answers.waiting('glim')).toEqual(uncle)
  })

  it.each([
    ['an answer the server cannot keep', refusal(422, 'E_INVALID_VISITOR'), 'invalid'],
    ['a tree that is no longer open here', refusal(404, 'E_TREE_NOT_FOUND'), 'locked'],
  ])('test_%s_is_not_kept_for_later', async (_, answer, kind) => {
    const said = answers.say('glim', uncle)
    ;(await sent()).flush(...answer)

    expect(await said).toEqual({ kind })
    expect(waiting()).toBeNull()
  })

  it.each([
    ['a body the server does not read', refusal(400, 'E_INVALID_JSON'), 'rejected'],
    ['a body that is too long', refusal(413, 'E_ANYTHING'), 'rejected'],
    ['a kind of body it does not take', refusal(415, 'E_UNSUPPORTED_MEDIA_TYPE'), 'rejected'],
    ['a request from another site', refusal(403, 'E_CROSS_SITE_REQUEST'), 'rejected'],
    ['a route for the keeper only', refusal(403, 'E_KEEPER_ONLY'), 'keeperOnly'],
    ['a link that opens nothing', refusal(404, 'E_INVITATION_NOT_FOUND'), 'closedLink'],
    ['a row that is gone', refusal(404, 'E_VISITOR_NOT_FOUND'), 'gone'],
  ])('test_%s_is_refused_for_good_and_leaves_no_name_on_the_device', async (_, answer, kind) => {
    const said = answers.say('glim', uncle)
    ;(await sent()).flush(...answer)

    expect(await said).toEqual({ kind: 'refused', why: { kind } })
    expect(waiting()).toBeNull()
    expect(answers.waiting('glim')).toBeNull()
    // The next start has nothing to send again.
    visit()
    expect(await answers.sendWaiting('glim')).toEqual({ kind: 'nothing' })
  })

  it('test_a_lock_ends_what_this_visit_said_and_tried', async () => {
    const first = answers.say('glim', uncle)
    await noConnection()
    expect(await first).toEqual({ kind: 'waiting', why: { kind: 'offline' } })
    // The tree is locked: what waited is wiped with it, and the count of this visit ends.
    TestBed.inject(WaitingAnswers).delete('glim')
    answers.forget('glim')

    // Somebody comes in again and says the same: it is a new answer, sent as the first one.
    const again = answers.say('glim', uncle)
    ;(await sent()).flush(recorded(uncle))
    expect(await again).toMatchObject({ kind: 'sent' })
    expect(await answers.sendWaiting('glim')).toEqual({ kind: 'nothing' })
  })

  it('test_the_answers_of_two_trees_do_not_wait_for_each_other', async () => {
    void answers.say('glim', uncle)
    void answers.say('other', cousin)
    await settled()

    const [glim, other] = [
      server.expectOne(route('/visitor')),
      server.expectOne('/api/v1/trees/other/visitor'),
    ]
    expect([glim.request.body, other.request.body]).toEqual([uncle, cousin])
    glim.flush(recorded(uncle))
    other.flush(recorded(cousin))
    await settled()
  })

  it('test_two_tabs_take_turns_under_the_name_of_the_tree', async () => {
    const said = answers.say('glim', uncle)
    ;(await sent()).flush(recorded(uncle))
    await said

    expect(turns).toEqual(['monkiroots:visitor-answer:glim'])
    // Another tab sent it first: this one finds nothing to send.
    localStorage.setItem(waitingAnswerKey('glim'), JSON.stringify(cousin))
    visit()
    const waited = answers.sendWaiting('glim')
    localStorage.removeItem(waitingAnswerKey('glim'))

    expect(await waited).toEqual({ kind: 'nothing' })
  })

  it('test_something_on_the_device_that_is_no_answer_is_dropped_and_never_sent', async () => {
    for (const text of ['not json', '{"name":7}', '[]', 'null']) {
      localStorage.setItem(waitingAnswerKey('glim'), text)

      expect(answers.waiting('glim')).toBeNull()
      expect(await answers.sendWaiting('glim')).toEqual({ kind: 'nothing' })
      expect(waiting()).toBeNull()
    }
  })

  it('test_blocked_storage_still_sends_the_answer_and_keeps_it_for_this_visit', async () => {
    const spies = (['getItem', 'setItem', 'removeItem'] as const).map((method) =>
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new DOMException('Blocked', 'SecurityError')
      })
    )
    const said = answers.say('glim', uncle)
    await noConnection()
    expect(await said).toMatchObject({ kind: 'waiting' })
    expect(answers.waiting('glim')).toEqual(uncle)

    window.dispatchEvent(new Event('online'))
    ;(await sent()).flush(recorded(uncle))
    await settled()
    expect(answers.waiting('glim')).toBeNull()
    for (const spy of spies) spy.mockRestore()
  })

  it('test_what_this_session_said_is_read_back_with_what_still_waits', async () => {
    const own = answers.own('glim')
    const request = server.expectOne(route('/visitor'))
    request.flush({ visitor: recorded(uncle) })

    expect(request.request.method).toBe('GET')
    expect(await own).toEqual({ kind: 'own', visitor: recorded(uncle), waiting: null })

    localStorage.setItem(waitingAnswerKey('glim'), JSON.stringify(cousin))
    const later = answers.own('glim')
    server.expectOne(route('/visitor')).flush({ visitor: recorded(uncle) })
    expect(await later).toMatchObject({ waiting: cousin })
  })

  it('test_a_session_that_said_nothing_reads_nothing', async () => {
    const own = answers.own('glim')
    server.expectOne(route('/visitor')).flush({ visitor: null })

    expect(await own).toEqual({ kind: 'own', visitor: null, waiting: null })
  })

  it('test_reading_back_a_tree_that_is_not_open_here_says_locked', async () => {
    const own = answers.own('glim')
    server.expectOne(route('/visitor')).flush(...refusal(404, 'E_TREE_NOT_FOUND'))

    expect(await own).toEqual({ kind: 'locked' })
  })
})
