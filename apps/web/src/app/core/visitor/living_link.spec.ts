import { signal } from '@angular/core'
import type { HttpTestingController } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import type { InvitationView } from '@monkiroots/shared'
import {
  FAKE_SECRET,
  refusal,
  route,
  settled,
  visitWithServer,
} from '../../../testing/visitor-requests'
import { UnfinishedWork } from '../app_update/unfinished_work'
import { TreeGate } from '../tree/tree_gate'
import { CLOCK } from '../clock'
import { LivingLink } from './living_link'
import { livingLinkKey, LivingLinkStore } from './living_link_store'
import { InvitationLinks } from './invitation_links'

const invitation: InvitationView = {
  ...{ id: 4, createdAt: '2026-12-01T10:00:00.000Z', expiresAt: '2026-12-31T10:00:00.000Z' },
  ...{ usedCount: 0, maxUses: 50, lastUsedAt: null, withdrawnAt: null, state: 'open' },
}
const other = FAKE_SECRET.replace('aB3', 'zZ9')

describe('LivingLink', () => {
  let server: HttpTestingController
  let living: LivingLink
  const timesClosed = signal(0)
  let now: Date

  /** A page load: what is in the memory of the page before is gone, what is stored is not. */
  function visit() {
    server = visitWithServer([
      { provide: TreeGate, useValue: { timesClosed } },
      { provide: CLOCK, useValue: () => now },
    ])
    living = TestBed.inject(LivingLink)
  }
  /** What `TreeGate` does when a tree is over here. */
  function lock() {
    timesClosed.update((times) => times + 1)
    TestBed.inject(LivingLinkStore).forget('glim')
  }
  const stored = () => localStorage.getItem(livingLinkKey('glim'))

  beforeEach(() => {
    localStorage.clear()
    now = new Date('2026-12-05T10:00:00.000Z')
    timesClosed.set(0)
    visit()
  })
  afterEach(() => {
    server.verify()
    vi.restoreAllMocks()
  })

  const answer = (method: string, body: object, slug = 'glim') =>
    server.expectOne({ method, url: route('/invitations').replace('glim', slug) }).flush(body)

  async function made(secret = FAKE_SECRET, id = 4) {
    const link = living.ask('glim')
    await settled()
    answer('POST', { invitation: { ...invitation, id }, secret })
    return link
  }

  it('test_a_second_ask_gives_the_same_link_with_what_the_server_says_of_it_now', async () => {
    const first = await made()
    const again = living.ask('glim')
    answer('GET', { invitations: [{ ...invitation, usedCount: 3 }] })

    expect(await again).toEqual({ ...first, invitation: { ...invitation, usedCount: 3 } })
  })

  it.each(['expired', 'used_up', 'withdrawn'] as const)(
    'test_a_link_that_is_%s_is_replaced_by_a_new_one',
    async (state) => {
      await made()
      const again = living.ask('glim')
      answer('GET', { invitations: [{ ...invitation, state }] })
      await settled()
      answer('POST', { invitation: { ...invitation, id: 5 }, secret: other })

      expect(await again).toMatchObject({
        invitation: { id: 5 },
        address: expect.stringContaining(other),
      })
    }
  )

  it('test_without_a_connection_the_known_link_is_not_called_ready', async () => {
    await made()
    const again = living.ask('glim')
    server.expectOne(route('/invitations')).error(new ProgressEvent('error'))

    expect(await again).toEqual({ kind: 'offline' })
    // It is still the one of this device.
    const later = living.ask('glim')
    answer('GET', { invitations: [invitation] })
    expect(await later).toMatchObject({ kind: 'made', invitation: { id: 4 } })
  })

  it('test_two_asks_at_once_make_one_link', async () => {
    const both = [living.ask('glim'), living.ask('glim')]
    answer('POST', { invitation, secret: FAKE_SECRET })
    const [first, second] = await Promise.all(both)

    expect(second).toEqual(first)
  })

  it('test_a_refusal_keeps_nothing_and_the_next_ask_tries_again', async () => {
    const refused = living.ask('glim')
    server.expectOne(route('/invitations')).flush(...refusal(409, 'E_GUEST_INVITATIONS_FULL'))
    expect(await refused).toEqual({ kind: 'full' })

    expect(await made()).toMatchObject({ kind: 'made' })
  })

  it('test_the_link_of_a_tree_is_not_given_for_another', async () => {
    await made()
    const elsewhere = living.ask('braces')
    answer('POST', { invitation: { ...invitation, id: 9 }, secret: other }, 'braces')

    expect(await elsewhere).toMatchObject({
      address: `${location.origin}/t/braces/invitacion#${other}`,
    })
  })

  it('test_a_lock_forgets_the_link', async () => {
    await made()
    lock()
    expect(stored()).toBeNull()

    expect(await made(other, 5)).toMatchObject({ invitation: { id: 5 } })
  })

  it('test_a_link_that_arrives_after_a_lock_is_given_to_nobody', async () => {
    const late = living.ask('glim')
    lock()
    answer('POST', { invitation, secret: FAKE_SECRET })
    expect(await late).toEqual({ kind: 'locked' })
    expect(stored()).toBeNull()

    expect(await made(other, 5)).toMatchObject({ invitation: { id: 5 } })
  })

  it('test_a_link_that_was_on_its_way_when_somebody_came_in_by_another_is_not_stored', async () => {
    const late = living.ask('glim')
    // Not a lock: `TreeGate.entered` forgets the link and counts no closing.
    TestBed.inject(LivingLinkStore).forget('glim')
    answer('POST', { invitation, secret: FAKE_SECRET })

    expect(await late).toMatchObject({ kind: 'made' })
    expect(stored()).toBeNull()
  })

  it('test_what_is_forgotten_of_another_tree_does_not_keep_a_link_from_being_stored', async () => {
    const link = living.ask('glim')
    TestBed.inject(LivingLinkStore).forget('moor')
    answer('POST', { invitation, secret: FAKE_SECRET })
    await link

    expect(stored()).not.toBeNull()
  })

  it('test_a_lock_while_the_known_link_is_asked_about_gives_no_address', async () => {
    await made()
    const late = living.ask('glim')
    lock()
    answer('GET', { invitations: [invitation] })

    expect(await late).toEqual({ kind: 'locked' })
  })

  it('test_after_a_reload_it_is_the_same_link_once_the_server_says_that_it_is_open', async () => {
    const first = await made()
    visit()
    const again = living.ask('glim')
    answer('GET', { invitations: [{ ...invitation, usedCount: 2 }] })

    expect(await again).toEqual({ ...first, invitation: { ...invitation, usedCount: 2 } })
  })

  it.each(['expired', 'used_up', 'withdrawn'] as const)(
    'test_a_list_that_says_%s_drops_what_is_stored_whoever_asked_for_it',
    async (state) => {
      await made()
      const listed = TestBed.inject(InvitationLinks).list('glim')
      answer('GET', { invitations: [{ ...invitation, state }] })
      await listed

      expect(stored()).toBeNull()
    }
  )

  it('test_a_list_that_was_asked_for_before_the_link_was_made_does_not_drop_it', async () => {
    const listed = TestBed.inject(InvitationLinks).list('glim')
    const early = server.expectOne({ method: 'GET', url: route('/invitations') })
    await made()
    early.flush({ invitations: [] })
    await listed

    expect(stored()).not.toBeNull()
  })

  it('test_withdrawing_it_drops_it_and_withdrawing_another_does_not', async () => {
    await made()
    const withdraw = async (id: number) => {
      const done = TestBed.inject(InvitationLinks).withdraw('glim', id)
      server.expectOne(route(`/invitations/${id}`)).flush(null)
      await done
    }
    await withdraw(9)
    expect(stored()).not.toBeNull()

    await withdraw(4)
    expect(stored()).toBeNull()
  })

  it('test_once_its_day_came_it_is_dropped_without_asking_the_server', async () => {
    await made()
    now = new Date(invitation.expiresAt)

    expect(await made(other, 5)).toMatchObject({ invitation: { id: 5 } })
  })

  it('test_a_storage_that_is_refused_keeps_it_for_as_long_as_the_page_lives', async () => {
    const blocked = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
    const first = await made()
    expect(stored()).toBeNull()
    const again = living.ask('glim')
    answer('GET', { invitations: [invitation] })
    expect(await again).toEqual(first)

    visit()
    expect(await made(other, 5)).toMatchObject({ invitation: { id: 5 } })
  })

  it('test_the_secret_is_stored_under_its_own_key_and_is_nowhere_else', async () => {
    await made()

    expect(JSON.parse(stored()!)).toEqual({
      ...{ id: 4, secret: FAKE_SECRET, expiresAt: invitation.expiresAt },
    })
    localStorage.removeItem(livingLinkKey('glim'))
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('mr_in_')
    for (const place of [location.href, document.title, JSON.stringify(history.state)]) {
      expect(place).not.toContain('mr_in_')
    }
  })

  it('test_a_new_build_waits_for_the_link_that_is_on_its_way', async () => {
    const work = TestBed.inject(UnfinishedWork)
    const link = living.ask('glim')
    expect(work.isAny()).toBe(true)
    answer('POST', { invitation, secret: FAKE_SECRET })
    await link

    expect(work.isAny()).toBe(false)
  })
})
