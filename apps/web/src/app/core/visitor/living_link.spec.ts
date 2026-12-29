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
import { LivingLink } from './living_link'

const invitation: InvitationView = {
  ...{ id: 4, createdAt: '2026-12-01T10:00:00.000Z', expiresAt: '2026-12-31T10:00:00.000Z' },
  ...{ usedCount: 0, maxUses: 50, lastUsedAt: null, withdrawnAt: null, state: 'open' },
}
const other = FAKE_SECRET.replace('aB3', 'zZ9')

describe('LivingLink', () => {
  let server: HttpTestingController
  let living: LivingLink
  const timesClosed = signal(0)

  beforeEach(() => {
    localStorage.clear()
    timesClosed.set(0)
    server = visitWithServer([{ provide: TreeGate, useValue: { timesClosed } }])
    living = TestBed.inject(LivingLink)
  })
  afterEach(() => server.verify())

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
    timesClosed.set(1)
    TestBed.tick()

    expect(await made(other, 5)).toMatchObject({ invitation: { id: 5 } })
  })

  it('test_a_link_that_arrives_after_a_lock_is_given_to_nobody', async () => {
    const late = living.ask('glim')
    timesClosed.set(1)
    TestBed.tick()
    answer('POST', { invitation, secret: FAKE_SECRET })
    expect(await late).toEqual({ kind: 'locked' })

    expect(await made(other, 5)).toMatchObject({ invitation: { id: 5 } })
  })

  it('test_a_lock_while_the_known_link_is_asked_about_gives_no_address', async () => {
    await made()
    const late = living.ask('glim')
    timesClosed.set(1)
    answer('GET', { invitations: [invitation] })

    expect(await late).toEqual({ kind: 'locked' })
  })

  it('test_the_secret_is_neither_stored_nor_in_the_address_bar_or_the_title', async () => {
    await made()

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
