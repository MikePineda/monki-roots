import type { HttpTestingController } from '@angular/common/http/testing'
import { TestBed } from '@angular/core/testing'
import type { InvitationView } from '@monkiroots/shared'
import { FAKE_SECRET, refusal, route, visitWithServer } from '../../../testing/visitor-requests'
import { DEVICE_KEY_STORAGE } from './device_key'
import { InvitationLinks } from './invitation_links'

const invitation: InvitationView = {
  ...{ id: 4, createdAt: '2026-12-01T10:00:00.000Z', expiresAt: '2026-12-15T10:00:00.000Z' },
  ...{ usedCount: 0, maxUses: 5, lastUsedAt: null, withdrawnAt: null, state: 'open' },
}

describe('InvitationLinks', () => {
  let server: HttpTestingController
  let links: InvitationLinks
  const deviceKey = () => localStorage.getItem(DEVICE_KEY_STORAGE)

  beforeEach(() => {
    localStorage.clear()
    server = visitWithServer()
    links = TestBed.inject(InvitationLinks)
  })

  afterEach(() => {
    server.verify()
    vi.restoreAllMocks()
  })

  it('test_a_new_link_is_an_address_with_its_secret_in_the_fragment_only', async () => {
    const made = links.make('glim')
    const sent = server.expectOne(route('/invitations'))
    sent.flush({ invitation, secret: FAKE_SECRET }, { status: 201, statusText: 'Created' })

    expect([sent.request.method, sent.request.body]).toEqual(['POST', {}])
    expect(sent.request.headers.get('X-Device-Key')).toBe(deviceKey())
    const result = await made
    expect(result).toEqual({
      kind: 'made',
      invitation,
      address: `${location.origin}/t/glim/invitacion#${FAKE_SECRET}`,
    })
    const address = new URL((result as { address: string }).address)
    expect(`${address.pathname}${address.search}`).toBe('/t/glim/invitacion')
    // The secret is in the address it is given in and nowhere else on the device.
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('mr_in_')
    expect(location.href).not.toContain('mr_in_')
  })

  it.each([
    ['too many in an hour', refusal(429, 'E_TOO_MANY_INVITATIONS', 600), 'tooMany'],
    ['a tree with as many links as it may have', refusal(409, 'E_TREE_INVITATIONS_FULL'), 'full'],
    [
      'as many links of guests as a tree may have',
      refusal(409, 'E_GUEST_INVITATIONS_FULL'),
      'full',
    ],
    [
      'a day in which guests made too many',
      refusal(429, 'E_TOO_MANY_GUEST_INVITATIONS', 3600),
      'tooMany',
    ],
    ['a tree that is not open here', refusal(404, 'E_TREE_NOT_FOUND'), 'locked'],
  ])('test_%s_makes_no_link', async (_, answer, kind) => {
    const made = links.make('glim')
    server.expectOne(route('/invitations')).flush(...answer)

    expect(await made).toMatchObject({ kind })
    expect(await made).not.toHaveProperty('address')
  })

  it('test_the_links_of_this_device_are_listed_with_its_key', async () => {
    const listed = links.list('glim')
    const sent = server.expectOne(route('/invitations'))
    sent.flush({ invitations: [invitation] })

    expect(sent.request.method).toBe('GET')
    expect(sent.request.headers.get('X-Device-Key')).toBe(deviceKey())
    expect(await listed).toEqual({ kind: 'listed', invitations: [invitation], areRemembered: true })
  })

  it('test_a_device_that_cannot_keep_its_key_says_that_its_list_is_of_this_visit_only', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    const made = links.make('glim')
    const first = server.expectOne(route('/invitations'))
    first.flush({ invitation, secret: FAKE_SECRET })
    await made
    const listed = links.list('glim')
    const second = server.expectOne(route('/invitations'))
    second.flush({ invitations: [invitation] })

    // The same key for as long as the visit lasts, so the link just made is in the list.
    expect(second.request.headers.get('X-Device-Key')).toBe(
      first.request.headers.get('X-Device-Key')
    )
    expect(await listed).toMatchObject({ kind: 'listed', areRemembered: false })
  })

  it('test_a_link_is_withdrawn_by_its_id', async () => {
    const withdrawn = links.withdraw('glim', 4)
    const sent = server.expectOne(route('/invitations/4'))
    sent.flush(null, { status: 204, statusText: 'No Content' })

    expect(sent.request.method).toBe('DELETE')
    expect(sent.request.headers.get('Content-Type')).toBe('application/json')
    expect(sent.request.headers.get('X-Device-Key')).toBe(deviceKey())
    expect(await withdrawn).toEqual({ kind: 'withdrawn' })
  })

  it('test_a_link_this_device_did_not_make_is_gone', async () => {
    const withdrawn = links.withdraw('glim', 99)
    server.expectOne(route('/invitations/99')).flush(...refusal(404, 'E_INVITATION_NOT_FOUND'))

    expect(await withdrawn).toEqual({ kind: 'gone' })
  })

  it('test_without_a_connection_every_method_says_offline', async () => {
    const all = [links.make('glim'), links.list('glim'), links.withdraw('glim', 4)]
    for (const sent of server.match(() => true)) sent.error(new ProgressEvent('error'))

    expect(await Promise.all(all)).toEqual(Array(3).fill({ kind: 'offline' }))
  })
})
