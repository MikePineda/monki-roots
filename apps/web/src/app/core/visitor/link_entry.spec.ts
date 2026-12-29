import type { HttpTestingController } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import type { TreeSummary } from '@monkiroots/shared'
import { FAKE_SECRET, refusal, route, visitWithServer } from '../../../testing/visitor-requests'
import { TreeGate } from '../tree/tree_gate'
import { LinkEntry } from './link_entry'

const tree: TreeSummary = {
  ...{ slug: 'glim', name: 'Familia Glimworth', unlocked: true },
  ...{ snapshotVersion: 1, legendCutoffYear: 1500 },
}

describe('LinkEntry', () => {
  let server: HttpTestingController
  let entry: LinkEntry
  let entered: TreeSummary[]
  let said: string

  const open = (address: string) => history.replaceState({ navigationId: 7 }, '', address)

  beforeEach(() => {
    entered = []
    const gate = { entered: async (found: TreeSummary) => void entered.push(found) }
    server = visitWithServer([{ provide: TreeGate, useValue: gate }])
    entry = TestBed.inject(LinkEntry)
    said = ''
    for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
      vi.spyOn(console, method).mockImplementation((...told) => void (said += told.join(' ')))
    }
    open(`/t/glim/invitacion?lang=en#${FAKE_SECRET}`)
  })

  afterEach(() => {
    server.verify()
    vi.restoreAllMocks()
    open('/')
  })

  it('test_reading_the_address_sends_nothing', () => {
    expect(entry.hasLink()).toBe(true)
    expect(entry.hasLink()).toBe(true)

    server.expectNone(() => true)
    expect(location.hash).toBe(`#${FAKE_SECRET}`)
  })

  it.each(['/t/glim/invitacion', '/t/glim/invitacion#top', `/t/glim/invitacion#${FAKE_SECRET}x`])(
    'test_an_address_without_a_link_has_none_and_asks_nothing: %s',
    async (address) => {
      open(address)

      expect(entry.hasLink()).toBe(false)
      expect(await entry.enter('glim')).toEqual({ kind: 'noLink' })
      server.expectNone(() => true)
      expect(`${location.pathname}${location.hash}`).toBe(address)
    }
  )

  it('test_coming_in_exchanges_the_secret_in_the_body_of_one_request', async () => {
    const coming = entry.enter('glim')
    const sent = server.expectOne(route('/invitations/redeem'))
    sent.flush(tree)

    expect(sent.request.method).toBe('POST')
    expect(sent.request.body).toEqual({ secret: FAKE_SECRET })
    expect(sent.request.urlWithParams).toBe(route('/invitations/redeem'))
    expect(sent.request.headers.keys()).toEqual(['Content-Type'])
    expect(await coming).toEqual({ kind: 'entered' })
  })

  it('test_once_inside_the_secret_is_out_of_the_address_and_the_tree_loads', async () => {
    const coming = entry.enter('glim')
    server.expectOne(route('/invitations/redeem')).flush(tree)
    await coming

    expect(`${location.pathname}${location.search}${location.hash}`).toBe(
      '/t/glim/invitacion?lang=en'
    )
    // In place: the entry that had the secret is the one that no longer has it.
    expect(history.state).toEqual({ navigationId: 7 })
    expect(entered).toEqual([tree])
    expect(entry.hasLink()).toBe(false)
  })

  it('test_the_secret_is_in_no_storage_log_or_title_at_any_moment', async () => {
    const coming = entry.enter('glim')
    const during = JSON.stringify({ ...localStorage, ...sessionStorage }) + document.title
    server.expectOne(route('/invitations/redeem')).flush(tree)
    const result = await coming
    const after = JSON.stringify({ ...localStorage, ...sessionStorage }) + document.title

    expect(`${during}${after}${said}${JSON.stringify(result)}${location.href}`).not.toContain(
      'mr_in_'
    )
  })

  it('test_a_link_that_no_longer_opens_says_so_and_nothing_more', async () => {
    const coming = entry.enter('glim')
    server.expectOne(route('/invitations/redeem')).flush(...refusal(404, 'E_INVITATION_NOT_FOUND'))

    expect(await coming).toEqual({ kind: 'closedLink' })
    expect(entered).toEqual([])
    // It opens nothing: it does not stay in the address either.
    expect(location.hash).toBe('')
    expect(said).toBe('')
  })

  it.each([
    [
      'too many tries',
      refusal(429, 'E_TOO_MANY_REQUESTS', 48),
      { kind: 'tooMany', retryAfterSeconds: 48 },
    ],
    ['a server that fails', refusal(500, 'E_ANYTHING'), { kind: 'failed' }],
    ['another refusal', refusal(403, 'E_CROSS_SITE_REQUEST'), { kind: 'failed' }],
  ])('test_%s_keeps_the_link_for_another_try', async (_, answer, result) => {
    const coming = entry.enter('glim')
    server.expectOne(route('/invitations/redeem')).flush(...answer)

    expect(await coming).toEqual(result)
    expect(location.hash).toBe(`#${FAKE_SECRET}`)
    expect(entered).toEqual([])
    expect(said).not.toContain('mr_in_')
  })

  it('test_without_a_connection_the_link_waits_in_the_address_and_works_later', async () => {
    const first = entry.enter('glim')
    server.expectOne(route('/invitations/redeem')).error(new ProgressEvent('error'))
    expect(await first).toEqual({ kind: 'offline' })
    expect(said).not.toContain('mr_in_')

    const second = entry.enter('glim')
    server.expectOne(route('/invitations/redeem')).flush(tree)
    expect(await second).toEqual({ kind: 'entered' })
  })

  it('test_two_presses_are_one_exchange', async () => {
    const [first, second] = [entry.enter('glim'), entry.enter('glim')]
    server.expectOne(route('/invitations/redeem')).flush(tree)

    expect(await Promise.all([first, second])).toEqual([{ kind: 'entered' }, { kind: 'entered' }])
    expect(entered).toEqual([tree])
  })

  it('test_a_second_tab_with_the_same_link_just_comes_in', async () => {
    // The first tab is inside. This one opens the same address: the server knows the
    // browser by its cookie and answers as the first time, without counting a use.
    const coming = entry.enter('glim')
    const sent = server.expectOne(route('/invitations/redeem'))
    sent.flush(tree)

    expect(sent.request.credentials).toBe('same-origin')
    expect(await coming).toEqual({ kind: 'entered' })
    expect(location.hash).toBe('')
  })
})
