import { APP_BASE_HREF, BrowserPlatformLocation, PlatformLocation } from '@angular/common'
import type { HttpTestingController, TestRequest } from '@angular/common/http/testing'
import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router, type Routes } from '@angular/router'
import type { TreeSummary } from '@monkiroots/shared'
import { FAKE_SECRET, refusal, route, visitWithServer } from '../../../testing/visitor-requests'
import { TreeGate } from '../tree/tree_gate'
import { LinkEntry } from './link_entry'

const tree: TreeSummary = {
  ...{ slug: 'glim', name: 'Familia Glimworth', unlocked: true },
  ...{ snapshotVersion: 1, legendCutoffYear: 1500 },
}

@Component({ template: '' })
class BlankPage {}

/** The real Router on the real history of the page: what it writes back is what is tested. */
const routes: Routes = [
  { path: 't/:slug/invitacion', component: BlankPage },
  { path: 'elsewhere', component: BlankPage },
  { path: 'refused', component: BlankPage, canActivate: [() => false] },
  { path: 'broken', loadComponent: () => Promise.reject(new Error('The part did not load.')) },
  { path: '', component: BlankPage },
]

describe('LinkEntry', () => {
  let server: HttpTestingController
  let router: Router
  let entry: LinkEntry
  let entered: TreeSummary[]
  /** Everything a secret could stay in, read when the tree is told to load. */
  let whenEntered: string
  let said: string

  const open = (address: string) => router.navigateByUrl(address)
  /** Where an address can be read from: the bar, what the Router remembers, and the history. */
  const addresses = () => `${location.href} ${router.url} ${JSON.stringify(history.state)}`
  const asked = (): Promise<TestRequest> =>
    vi.waitFor(() => server.expectOne(route('/invitations/redeem')))

  beforeEach(async () => {
    entered = []
    whenEntered = ''
    const gate = {
      entered: async (found: TreeSummary) => {
        whenEntered = addresses()
        entered.push(found)
      },
    }
    server = visitWithServer([
      provideRouter(routes),
      // A test page has a history of its own by default: this one has the browser's.
      { provide: PlatformLocation, useClass: BrowserPlatformLocation },
      { provide: APP_BASE_HREF, useValue: '/' },
      { provide: TreeGate, useValue: gate },
    ])
    router = TestBed.inject(Router)
    // As a started app does: the Router follows the back button too.
    router.setUpLocationChangeListener()
    entry = TestBed.inject(LinkEntry)
    said = ''
    for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
      vi.spyOn(console, method).mockImplementation((...told) => void (said += told.join(' ')))
    }
    await open(`/t/glim/invitacion?lang=en#${FAKE_SECRET}`)
  })

  afterEach(async () => {
    server.verify()
    vi.restoreAllMocks()
    await open('/')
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
      await open(address)

      expect(entry.hasLink()).toBe(false)
      expect(await entry.enter('glim')).toEqual({ kind: 'noLink' })
      server.expectNone(() => true)
      expect(`${location.pathname}${location.hash}`).toBe(address)
      expect(router.url).toBe(address)
    }
  )

  it('test_coming_in_exchanges_the_secret_in_the_body_of_one_request', async () => {
    const coming = entry.enter('glim')
    const sent = await asked()
    sent.flush(tree)

    expect(sent.request.method).toBe('POST')
    expect(sent.request.body).toEqual({ secret: FAKE_SECRET })
    expect(sent.request.urlWithParams).toBe(route('/invitations/redeem'))
    expect(sent.request.headers.keys()).toEqual(['Content-Type'])
    expect(await coming).toEqual({ kind: 'entered' })
  })

  it('test_the_secret_is_out_of_the_address_before_it_is_sent', async () => {
    const coming = entry.enter('glim')
    const sent = await asked()

    // No answer yet: the bar, the Router and the history have already lost it.
    expect(addresses()).not.toContain('mr_in_')
    expect(`${location.pathname}${location.search}${location.hash}`).toBe(
      '/t/glim/invitacion?lang=en'
    )
    expect(router.url).toBe('/t/glim/invitacion?lang=en')
    sent.flush(tree)
    await coming
  })

  it('test_the_address_is_replaced_in_place_and_never_added_to_the_history', async () => {
    const [pushed, replaced] = [vi.spyOn(history, 'pushState'), vi.spyOn(history, 'replaceState')]
    const entries = history.length
    const coming = entry.enter('glim')
    ;(await asked()).flush(tree)
    await coming

    // Going back finds the page before the link, not the link.
    expect(pushed).not.toHaveBeenCalled()
    expect(replaced).toHaveBeenCalledTimes(1)
    expect(replaced.mock.calls[0][2]).toBe('/t/glim/invitacion?lang=en')
    expect(history.length).toBe(entries)
  })

  it('test_the_tree_loads_only_after_the_secret_is_gone', async () => {
    const coming = entry.enter('glim')
    ;(await asked()).flush(tree)
    await coming

    expect(entered).toEqual([tree])
    expect(whenEntered).toContain('/t/glim/invitacion?lang=en')
    expect(whenEntered).not.toContain('mr_in_')
    expect(entry.hasLink()).toBe(false)
  })

  it('test_the_secret_is_in_no_storage_log_or_title_at_any_moment', async () => {
    const coming = entry.enter('glim')
    const during = JSON.stringify({ ...localStorage, ...sessionStorage }) + document.title
    ;(await asked()).flush(tree)
    const result = await coming
    const after = JSON.stringify({ ...localStorage, ...sessionStorage }) + document.title

    expect(`${during}${after}${said}${JSON.stringify(result)}${addresses()}`).not.toContain(
      'mr_in_'
    )
  })

  it('test_a_link_that_no_longer_opens_says_so_and_nothing_more', async () => {
    const coming = entry.enter('glim')
    ;(await asked()).flush(...refusal(404, 'E_INVITATION_NOT_FOUND'))

    expect(await coming).toEqual({ kind: 'closedLink' })
    expect(entered).toEqual([])
    expect(addresses()).not.toContain('mr_in_')
    // It opens nothing: the page does not keep it for another try either.
    expect(entry.hasLink()).toBe(false)
    expect(await entry.enter('glim')).toEqual({ kind: 'noLink' })
    expect(said).toBe('')
  })

  describe('a navigation that the Router undoes writes no secret back', () => {
    const undone = async () => {
      // A guard says no, and a part of the app that does not load.
      expect(await router.navigateByUrl('/refused')).toBe(false)
      await expect(router.navigateByUrl('/broken')).rejects.toThrow('The part did not load.')
      return addresses()
    }

    it('test_after_coming_in', async () => {
      const coming = entry.enter('glim')
      ;(await asked()).flush(tree)
      await coming

      expect(await undone()).not.toContain('mr_in_')
      expect(router.url).toBe('/t/glim/invitacion?lang=en')
    })

    it('test_after_an_entry_that_was_refused', async () => {
      const coming = entry.enter('glim')
      ;(await asked()).flush(...refusal(404, 'E_INVITATION_NOT_FOUND'))
      await coming

      expect(await undone()).not.toContain('mr_in_')
    })

    it('test_while_the_exchange_has_no_answer_and_after_one_that_never_came', async () => {
      const coming = entry.enter('glim')
      const sent = await asked()

      expect(await undone()).not.toContain('mr_in_')
      sent.error(new ProgressEvent('error'))
      await coming
      expect(await undone()).not.toContain('mr_in_')
    })

    it('test_and_going_elsewhere_and_back_finds_none', async () => {
      const coming = entry.enter('glim')
      ;(await asked()).flush(tree)
      await coming
      await open('/elsewhere')

      history.back()
      await vi.waitFor(() => expect(router.url).toBe('/t/glim/invitacion?lang=en'))
      expect(addresses()).not.toContain('mr_in_')
    })
  })

  it.each([
    [
      'too many tries',
      refusal(429, 'E_TOO_MANY_REQUESTS', 48),
      { kind: 'tooMany', retryAfterSeconds: 48 },
    ],
    ['a server that fails', refusal(500, 'E_ANYTHING'), { kind: 'failed' }],
    ['another refusal', refusal(403, 'E_CROSS_SITE_REQUEST'), { kind: 'failed' }],
  ])('test_%s_keeps_the_link_in_the_page_for_another_try', async (_, answer, result) => {
    const coming = entry.enter('glim')
    ;(await asked()).flush(...answer)

    expect(await coming).toEqual(result)
    // Not in the address: whoever copies it now hands out no link.
    expect(addresses()).not.toContain('mr_in_')
    expect(entry.hasLink()).toBe(true)
    expect(entered).toEqual([])
    expect(said).not.toContain('mr_in_')
  })

  it('test_without_a_connection_the_link_waits_in_the_page_and_works_later', async () => {
    const first = entry.enter('glim')
    ;(await asked()).error(new ProgressEvent('error'))
    expect(await first).toEqual({ kind: 'offline' })
    expect(said).not.toContain('mr_in_')

    const second = entry.enter('glim')
    const again = await asked()
    again.flush(tree)
    expect(again.request.body).toEqual({ secret: FAKE_SECRET })
    expect(await second).toEqual({ kind: 'entered' })
    expect(entry.hasLink()).toBe(false)
  })

  it('test_two_presses_are_one_exchange', async () => {
    const [first, second] = [entry.enter('glim'), entry.enter('glim')]
    ;(await asked()).flush(tree)

    expect(await Promise.all([first, second])).toEqual([{ kind: 'entered' }, { kind: 'entered' }])
    expect(entered).toEqual([tree])
  })

  it('test_a_second_tab_with_the_same_link_just_comes_in', async () => {
    // The first tab is inside. This one opens the same address: the server knows the
    // browser by its cookie and answers as the first time, without counting a use.
    const coming = entry.enter('glim')
    const sent = await asked()
    sent.flush(tree)

    expect(sent.request.credentials).toBe('same-origin')
    expect(await coming).toEqual({ kind: 'entered' })
    expect(location.hash).toBe('')
  })
})
