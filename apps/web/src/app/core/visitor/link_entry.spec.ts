import { APP_BASE_HREF, BrowserPlatformLocation, PlatformLocation } from '@angular/common'
import type { HttpTestingController, TestRequest } from '@angular/common/http/testing'
import { Component } from '@angular/core'
import type { MockInstance } from 'vitest'
import { TestBed } from '@angular/core/testing'
import {
  NavigationCancel,
  NavigationEnd,
  provideRouter,
  Router,
  type Routes,
} from '@angular/router'
import type { TreeSummary } from '@monkiroots/shared'
import {
  FAKE_SECRET,
  refusal,
  route,
  settled,
  visitWithServer,
} from '../../../testing/visitor-requests'
import { TreeGate } from '../tree/tree_gate'
import { KeptLink } from './kept_link'
import { FORGET_TRIES, LinkEntry } from './link_entry'
import { ADDRESS_LIMIT_MS } from './time_limits'

const tree: TreeSummary = {
  ...{ slug: 'glim', name: 'Familia Glimworth', unlocked: true },
  ...{ snapshotVersion: 1, legendCutoffYear: 1500 },
}

/** Another link of the same shape, as a relative gets it who is sent a second one. */
const NEWER_SECRET = FAKE_SECRET.replace('xyz', 'XYZ')

@Component({ template: '' })
class BlankPage {}

/** How many of the next navigations to the page of the link are refused. */
let refusals = 0
/** Whether the page of the link waits as `/slow` does. */
let waits = false
/** Lets a navigation to `/slow` go on, once the test says so. */
let goOn: (may: boolean) => void = () => undefined

/** The real Router on the real history of the page: what it writes back is what is tested. */
const routes: Routes = [
  {
    path: 't/:slug/invitacion',
    component: BlankPage,
    // Asked again when only the fragment changes: a test can refuse that navigation too.
    runGuardsAndResolvers: 'always',
    canActivate: [() => (waits ? new Promise<boolean>((may) => (goOn = may)) : refusals-- <= 0)],
  },
  { path: 't/:slug', component: BlankPage },
  { path: 'elsewhere', component: BlankPage },
  { path: 'slow', component: BlankPage, canActivate: [() => new Promise((may) => (goOn = may))] },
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
    refusals = 0
    waits = false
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
    refusals = 0
    waits = false
    await open('/')
  })

  it('test_reading_the_address_sends_nothing', () => {
    expect(entry.hasLink('glim')).toBe(true)
    expect(entry.hasLink('glim')).toBe(true)

    server.expectNone(() => true)
    expect(location.hash).toBe(`#${FAKE_SECRET}`)
  })

  it.each(['/t/glim/invitacion', '/t/glim/invitacion#top', `/t/glim/invitacion#${FAKE_SECRET}x`])(
    'test_an_address_without_a_link_has_none_and_asks_nothing: %s',
    async (address) => {
      await open(address)

      expect(entry.hasLink('glim')).toBe(false)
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
    expect(entry.hasLink('glim')).toBe(false)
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
    expect(entry.hasLink('glim')).toBe(false)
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

  describe('the entries of the history behind the one somebody came in on', () => {
    /** Opens the link, goes to another page of the tree and comes in there. */
    const enterElsewhere = async (...answer: Parameters<TestRequest['flush']>) => {
      TestBed.inject(KeptLink).read()
      await open('/t/glim')
      const coming = entry.enter('glim')
      ;(await asked()).flush(...answer)
      return coming
    }
    const back = async () => {
      history.back()
      await vi.waitFor(() => expect(location.pathname).toBe('/t/glim/invitacion'))
      await vi.waitFor(() => expect(router.url).toBe('/t/glim/invitacion?lang=en'))
    }

    it.each([
      ['used', [tree], 'entered'],
      ['refused', refusal(404, 'E_INVITATION_NOT_FOUND'), 'closedLink'],
      ['never to be taken', refusal(422, 'E_VALIDATION_ERROR'), 'failed'],
    ] as const)('test_going_back_to_a_link_that_was_%s_cleans_it', async (_, answer, kind) => {
      const [body, ...rest] = answer
      expect(await enterElsewhere(body, ...rest)).toMatchObject({ kind })
      const seen: boolean[] = []
      const heard = router.events.subscribe(() => seen.push(entry.hasLink('glim')))
      await back()
      heard.unsubscribe()

      expect(addresses()).not.toContain('mr_in_')
      // Not for a moment either: nobody is offered to come in by it again.
      expect(seen.length).toBeGreaterThan(0)
      expect(seen).not.toContain(true)
      expect(await entry.enter('glim')).toEqual({ kind: 'noLink' })
      // It is out of that entry for good, and the page after it is still there.
      history.forward()
      await vi.waitFor(() => expect(router.url).toBe('/t/glim'))
      await back()
      expect(addresses()).not.toContain('mr_in_')
    })

    it.each([
      ['used', [tree], 'entered'],
      ['refused', refusal(404, 'E_INVITATION_NOT_FOUND'), 'closedLink'],
    ] as const)(
      'test_going_back_before_the_answer_leaves_no_link_that_was_%s_there',
      async (_, [body, ...rest], kind) => {
        TestBed.inject(KeptLink).read()
        await open('/t/glim')
        const coming = entry.enter('glim')
        const sent = await asked()
        history.back()
        await vi.waitFor(() => expect(router.url).toContain(FAKE_SECRET))
        sent.flush(body, ...rest)

        // No other navigation is needed, and the tree loads after it.
        expect(await coming).toMatchObject({ kind })
        expect(`${addresses()}${whenEntered}`).not.toContain('mr_in_')
        expect(entry.hasLink('glim')).toBe(false)
      }
    )

    it.each([
      ['used', [tree], 'entered'],
      ['refused', refusal(404, 'E_INVITATION_NOT_FOUND'), 'closedLink'],
    ] as const)(
      'test_a_way_back_that_never_ends_leaves_no_link_that_was_%s_in_the_address',
      async (_, [body, ...rest], kind) => {
        TestBed.inject(KeptLink).read()
        await open('/t/glim')
        const coming = entry.enter('glim')
        const sent = await asked()
        // The guard of the page of the link does not answer.
        waits = true
        history.back()
        await vi.waitFor(() => expect(location.hash).toBe(`#${FAKE_SECRET}`))
        vi.useFakeTimers()
        try {
          sent.flush(body, ...rest)
          await vi.advanceTimersByTimeAsync(ADDRESS_LIMIT_MS)
        } finally {
          vi.useRealTimers()
        }

        expect(await coming).toMatchObject({ kind })
        expect(`${addresses()}${whenEntered}`).not.toContain('mr_in_')
        expect(entry.hasLink('glim')).toBe(false)
        // And if it ends after all, it brings nothing back.
        waits = false
        goOn(true)
        await vi.waitFor(() => expect(router.currentNavigation()).toBeNull())
        await vi.waitFor(() => expect(addresses()).not.toContain('mr_in_'))
      }
    )

    it('test_a_link_that_cannot_be_cleaned_after_its_use_opens_no_tree_on_that_address', async () => {
      const coming = entry.enter('glim')
      const sent = await asked()
      // What the Router remembers has it again, and nobody can make it forget.
      vi.spyOn(router, 'url', 'get').mockReturnValue(`/t/glim/invitacion#${FAKE_SECRET}`)
      sent.flush(tree)

      expect(await coming).toEqual({ kind: 'failed' })
      expect(entered).toEqual([])
      expect(entry.hasLink('glim')).toBe(false)
    })

    it('test_a_link_that_waits_for_another_try_is_still_one_there', async () => {
      const failed = refusal(500, 'E_ANYTHING')
      expect(await enterElsewhere(...failed)).toEqual({ kind: 'failed' })
      history.back()
      await vi.waitFor(() => expect(router.url).toContain(FAKE_SECRET))

      expect(entry.hasLink('glim')).toBe(true)
    })

    it('test_a_new_link_works_after_one_that_was_used', async () => {
      await enterElsewhere(tree)
      await open(`/t/glim/invitacion#${NEWER_SECRET}`)
      await settled()

      // It is left where it is until somebody asks to come in.
      expect(location.hash).toBe(`#${NEWER_SECRET}`)
      expect(entry.hasLink('glim')).toBe(true)
      const coming = entry.enter('glim')
      const sent = await asked()
      sent.flush(tree)
      expect(sent.request.body).toEqual({ secret: NEWER_SECRET })
      expect(await coming).toEqual({ kind: 'entered' })
    })
  })

  it.each([
    [
      'too many tries',
      refusal(429, 'E_TOO_MANY_REQUESTS', 48),
      { kind: 'tooMany', retryAfterSeconds: 48 },
    ],
    ['a server that fails', refusal(500, 'E_ANYTHING'), { kind: 'failed' }],
    [
      'a tree that takes nobody else for now',
      refusal(409, 'E_TREE_VISITORS_FULL'),
      { kind: 'failed' },
    ],
  ])('test_%s_keeps_the_link_in_the_page_for_another_try', async (_, answer, result) => {
    const coming = entry.enter('glim')
    ;(await asked()).flush(...answer)

    expect(await coming).toEqual(result)
    // Not in the address: whoever copies it now hands out no link.
    expect(addresses()).not.toContain('mr_in_')
    expect(entry.hasLink('glim')).toBe(true)
    expect(entered).toEqual([])
    expect(said).not.toContain('mr_in_')
  })

  it.each([
    ['a request from another site', refusal(403, 'E_CROSS_SITE_REQUEST')],
    ['a body the server does not read', refusal(400, 'E_INVALID_JSON')],
    ['a secret it cannot keep', refusal(422, 'E_VALIDATION_ERROR')],
    ['a tree that is not there', refusal(404, 'E_TREE_NOT_FOUND')],
  ])('test_%s_fails_for_good_and_the_page_forgets_the_link', async (_, answer) => {
    const coming = entry.enter('glim')
    ;(await asked()).flush(...answer)

    expect(await coming).toEqual({ kind: 'failed' })
    expect(addresses()).not.toContain('mr_in_')
    // Sending the same again changes nothing: there is nothing to try again.
    expect(entry.hasLink('glim')).toBe(false)
    expect(await entry.enter('glim')).toEqual({ kind: 'noLink' })
    expect(entered).toEqual([])
  })

  describe('the link is of one tree', () => {
    const offline = async () => {
      const coming = entry.enter('glim')
      ;(await asked()).error(new ProgressEvent('error'))
      expect(await coming).toEqual({ kind: 'offline' })
    }

    it('test_a_link_the_page_kept_is_never_sent_to_another_tree', async () => {
      await offline()

      expect([entry.hasLink('glim'), entry.hasLink('other')]).toEqual([true, false])
      expect(await entry.enter('other')).toEqual({ kind: 'noLink' })
      server.expectNone(() => true)
      // Asking for another tree spent nothing and forgot nothing.
      const again = entry.enter('glim')
      const sent = await asked()
      sent.flush(tree)
      expect(sent.request.body).toEqual({ secret: FAKE_SECRET })
      expect(await again).toEqual({ kind: 'entered' })
    })

    it('test_coming_into_one_tree_is_no_answer_for_another_that_asks_meanwhile', async () => {
      const coming = entry.enter('glim')
      const other = entry.enter('other')
      const twice = entry.enter('glim')

      expect(await other).toEqual({ kind: 'noLink' })
      const sent = await asked()
      sent.flush(tree)
      expect(await Promise.all([coming, twice])).toEqual([{ kind: 'entered' }, { kind: 'entered' }])
      expect(entered).toHaveLength(1)
    })

    it('test_a_link_in_the_address_is_not_sent_to_the_tree_of_another_address', async () => {
      expect(entry.hasLink('other')).toBe(false)
      expect(await entry.enter('other')).toEqual({ kind: 'noLink' })

      server.expectNone(() => true)
      // Nothing was asked of this address: it is as it was.
      expect(location.hash).toBe(`#${FAKE_SECRET}`)
    })

    it('test_a_kept_link_is_one_on_the_other_pages_of_its_tree_and_on_none_of_another', async () => {
      await offline()
      await open('/t/glim')
      expect([entry.hasLink('glim'), entry.hasLink('other')]).toEqual([true, false])

      await open('/t/other/invitacion')
      expect([entry.hasLink('glim'), entry.hasLink('other')]).toEqual([true, false])
      expect(await entry.enter('other')).toEqual({ kind: 'noLink' })
      server.expectNone(() => true)
    })

    it('test_a_link_in_the_address_is_used_before_one_that_the_page_kept', async () => {
      await offline()
      // The relative opens a newer link in the same tab.
      await open(`/t/glim/invitacion#${NEWER_SECRET}`)

      const coming = entry.enter('glim')
      const sent = await asked()
      sent.flush(tree)
      expect(sent.request.body).toEqual({ secret: NEWER_SECRET })
      expect(await coming).toEqual({ kind: 'entered' })
      expect(addresses()).not.toContain('mr_in_')
    })

    it('test_a_link_that_let_somebody_in_is_not_kept_for_a_second_use', async () => {
      await offline()
      const coming = entry.enter('glim')
      ;(await asked()).flush(tree)
      await coming

      expect(entry.hasLink('glim')).toBe(false)
      expect(await entry.enter('glim')).toEqual({ kind: 'noLink' })
    })

    it('test_a_lock_of_its_tree_forgets_the_link_the_page_kept', async () => {
      await offline()
      // What the gate does when the tree is locked here or in another tab.
      TestBed.inject(KeptLink).forget('other')
      expect(entry.hasLink('glim')).toBe(true)
      TestBed.inject(KeptLink).forget('glim')

      expect(entry.hasLink('glim')).toBe(false)
      expect(await entry.enter('glim')).toEqual({ kind: 'noLink' })
      server.expectNone(() => true)
    })
  })

  describe('while the address has the secret it is not sent', () => {
    /** The navigations by which the link was asked out of the address. */
    const forgetting = (navigations: MockInstance<Router['navigateByUrl']>) =>
      navigations.mock.calls.filter(([, extras]) => extras?.replaceUrl === true)

    it('test_an_address_that_cannot_be_cleaned_sends_nothing_and_asks_to_try_again', async () => {
      const navigations = vi.spyOn(router, 'navigateByUrl')
      refusals = Infinity

      expect(await entry.enter('glim')).toEqual({ kind: 'failed' })
      server.expectNone(() => true)
      expect(entered).toEqual([])
      // It was asked for as many times as it may be, and no more.
      expect(FORGET_TRIES).toBe(3)
      expect(forgetting(navigations)).toHaveLength(3)
      // The link is still there, in the address and for another try.
      expect(location.hash).toBe(`#${FAKE_SECRET}`)
      expect(entry.hasLink('glim')).toBe(true)

      refusals = 0
      const coming = entry.enter('glim')
      const sent = await asked()
      expect(addresses()).not.toContain('mr_in_')
      sent.flush(tree)
      expect(await coming).toEqual({ kind: 'entered' })
    })

    it('test_it_is_asked_out_again_when_something_got_in_the_way_twice', async () => {
      const navigations = vi.spyOn(router, 'navigateByUrl')
      refusals = FORGET_TRIES - 1
      const coming = entry.enter('glim')
      const sent = await asked()

      expect(forgetting(navigations)).toHaveLength(FORGET_TRIES)
      expect(addresses()).not.toContain('mr_in_')
      sent.flush(tree)
      expect(await coming).toEqual({ kind: 'entered' })
    })

    it('test_what_the_router_remembers_counts_as_the_address', async () => {
      // As the app does at its start, and then somebody rewrites the history behind the Router.
      TestBed.inject(KeptLink).read()
      history.replaceState(history.state, '', '/t/glim/invitacion?lang=en')
      expect(location.hash).toBe('')
      expect(router.url).toContain('mr_in_')

      const coming = entry.enter('glim')
      const sent = await asked()
      // The Router would have written it back at the next navigation that it undoes.
      expect(router.url).toBe('/t/glim/invitacion?lang=en')
      sent.flush(tree)
      await coming
      expect(await router.navigateByUrl('/refused')).toBe(false)
      expect(addresses()).not.toContain('mr_in_')
    })

    it('test_what_the_router_remembers_and_cannot_forget_sends_nothing', async () => {
      TestBed.inject(KeptLink).read()
      history.replaceState(history.state, '', '/t/glim/invitacion?lang=en')
      refusals = Infinity

      expect(await entry.enter('glim')).toEqual({ kind: 'failed' })
      server.expectNone(() => true)
    })

    it('test_a_navigation_on_its_way_is_waited_for_and_not_cancelled', async () => {
      const going = router.navigateByUrl('/slow')
      const coming = entry.enter('glim')
      await settled()
      await settled()

      // Still on its way: nothing was sent, and nothing took its place.
      server.expectNone(() => true)
      expect(router.currentNavigation()?.finalUrl?.toString()).toBe('/slow')
      goOn(true)
      expect(await going).toBe(true)
      const sent = await asked()
      expect(sent.request.body).toEqual({ secret: FAKE_SECRET })
      expect(router.url).toBe('/slow')
      expect(addresses()).not.toContain('mr_in_')
      sent.flush(tree)
      expect(await coming).toEqual({ kind: 'entered' })
    })

    it('test_what_only_the_history_has_counts_as_the_address', async () => {
      await open('/t/glim/invitacion')
      // As when somebody goes back, before the Router has heard of it.
      history.replaceState(history.state, '', `/t/glim/invitacion#${FAKE_SECRET}`)
      expect(router.url).toBe('/t/glim/invitacion')

      const coming = entry.enter('glim')
      const sent = await asked()
      expect(addresses()).not.toContain('mr_in_')
      sent.flush(tree)
      expect(await coming).toEqual({ kind: 'entered' })
    })

    it('test_what_takes_the_place_of_the_last_try_is_waited_for_too', async () => {
      refusals = FORGET_TRIES - 1
      const navigate = router.navigateByUrl.bind(router)
      let tries = 0
      vi.spyOn(router, 'navigateByUrl').mockImplementation((to, extras) => {
        const going = navigate(to, extras)
        // Somebody presses a link of the page during the last try.
        if (extras?.replaceUrl === true && ++tries === FORGET_TRIES) void navigate('/slow')
        return going
      })
      const coming = entry.enter('glim')
      await vi.waitFor(() => expect(tries).toBe(FORGET_TRIES))
      await settled()
      server.expectNone(() => true)
      goOn(true)

      // It led away from the address of the link: there is nothing left to take out.
      ;(await asked()).flush(tree)
      expect(router.url).toBe('/slow')
      expect(await coming).toEqual({ kind: 'entered' })
    })

    it('test_a_navigation_that_begins_as_another_ends_is_waited_for_too', async () => {
      const first = router.navigateByUrl('/slow')
      let second: Promise<boolean> | null = null
      let hasBegun = false
      const heard = router.events.subscribe((event) => {
        // The Router may say it twice, the second time while this one begins.
        if (!(event instanceof NavigationCancel) || hasBegun) return
        hasBegun = true
        second = router.navigateByUrl('/slow')
      })
      const coming = entry.enter('glim')
      await settled()
      goOn(false)
      expect(await first).toBe(false)
      await settled()
      await settled()

      // The second is on its way, and the link still in the address: nothing cancels it.
      server.expectNone(() => true)
      goOn(true)
      expect(await second).toBe(true)
      heard.unsubscribe()
      ;(await asked()).flush(tree)
      expect(await coming).toEqual({ kind: 'entered' })
      expect(router.url).toBe('/slow')
    })

    it('test_coming_in_while_the_router_says_that_a_navigation_ended_waits_for_nothing', async () => {
      let coming: Promise<unknown> | null = null
      const heard = router.events.subscribe((event) => {
        if (event instanceof NavigationEnd) coming ??= entry.enter('glim')
      })
      await open(`/t/glim/invitacion#${NEWER_SECRET}`)
      ;(await asked()).flush(tree)

      expect(await coming).toEqual({ kind: 'entered' })
      heard.unsubscribe()
    })

    it('test_a_navigation_that_never_ends_is_not_waited_for_for_ever', async () => {
      vi.useFakeTimers()
      try {
        const going = router.navigateByUrl('/slow')
        let result: unknown = null
        void entry.enter('glim').then((ended) => (result = ended))
        await vi.advanceTimersByTimeAsync(ADDRESS_LIMIT_MS - 1)
        expect(result).toBeNull()
        await vi.advanceTimersByTimeAsync(1)

        expect(result).toEqual({ kind: 'failed' })
        server.expectNone(() => true)
        expect(entry.hasLink('glim')).toBe(true)
        // Whatever ends later finds nobody waiting: the address is as it was left.
        goOn(false)
        expect(await going).toBe(false)
        await vi.advanceTimersByTimeAsync(0)
        expect(location.hash).toBe(`#${FAKE_SECRET}`)
        expect(vi.getTimerCount()).toBe(0)
      } finally {
        vi.useRealTimers()
      }
      const again = entry.enter('glim')
      ;(await asked()).flush(tree)
      expect(await again).toEqual({ kind: 'entered' })
    })

    it('test_a_navigation_on_its_way_that_is_refused_leaves_the_link_to_be_asked_out', async () => {
      const going = router.navigateByUrl('/slow')
      const coming = entry.enter('glim')
      await settled()
      goOn(false)

      expect(await going).toBe(false)
      const sent = await asked()
      // The Router wrote its own address back, and then let go of the fragment.
      expect(router.url).toBe('/t/glim/invitacion?lang=en')
      expect(addresses()).not.toContain('mr_in_')
      sent.flush(tree)
      await coming
    })
  })

  describe('a link read when the app starts', () => {
    it('test_it_survives_a_navigation_that_drops_the_fragment_before_anybody_comes_in', async () => {
      TestBed.inject(KeptLink).read()
      // As the layout of a tree takes an invitation out of the query.
      await router.navigate([], {
        ...{ queryParams: { lang: null }, queryParamsHandling: 'merge' },
        ...{ replaceUrl: true, scroll: 'manual' },
      })
      expect(`${location.pathname}${location.search}${location.hash}`).toBe('/t/glim/invitacion')

      expect(entry.hasLink('glim')).toBe(true)
      const coming = entry.enter('glim')
      const sent = await asked()
      sent.flush(tree)
      expect(sent.request.body).toEqual({ secret: FAKE_SECRET })
      expect(await coming).toEqual({ kind: 'entered' })
    })

    it('test_a_link_that_nobody_read_is_lost_with_its_fragment', async () => {
      await router.navigate([], { queryParams: { lang: null }, queryParamsHandling: 'merge' })

      expect(entry.hasLink('glim')).toBe(false)
      expect(await entry.enter('glim')).toEqual({ kind: 'noLink' })
    })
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
    expect(entry.hasLink('glim')).toBe(false)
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
