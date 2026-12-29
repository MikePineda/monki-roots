import { asDesktop } from '../../../testing/desktop-window'
import { FakeTreeServer, fakeInvitation } from '../../../testing/fake-tree-server'
import { leaveInside, visitInside } from '../../../testing/inviting-visit'
import { spokenText } from '../../../testing/spoken-text'

const DAY = 24 * 60 * 60 * 1000
const days = (count: number) => new Date(Date.now() + count * DAY).toISOString()

function withLinks() {
  const server = new FakeTreeServer()
  server.invitations = [
    fakeInvitation({ id: 3 }),
    fakeInvitation({ id: 2, createdAt: days(-5), expiresAt: days(25), usedCount: 6 }),
    fakeInvitation({
      ...{ id: 1, createdAt: days(-40), expiresAt: days(-10), usedCount: 12, state: 'expired' },
    }),
  ]
  return server
}

describe('InvitationsPage', () => {
  let leaveTheDesktop: (() => void) | undefined

  beforeEach(() => localStorage.clear())
  afterEach(() => {
    leaveInside()
    leaveTheDesktop?.()
    leaveTheDesktop = undefined
  })

  it('test_each_link_says_when_it_was_made_how_many_came_in_and_until_when_it_works', async () => {
    const { all, appears } = await visitInside('/tu/invitaciones', withLinks())
    await appears('invitations.link')
    const rows = all('invitations.link').map((row) => spokenText(row))

    expect(rows).toHaveLength(3)
    expect(rows[0]).toMatch(/^Enlace de hoy Nadie ha entrado\. Vale hasta el .+\. Retirar$/)
    expect(rows[1]).toMatch(/^Enlace del .+ Han entrado 6 de 50\. Vale hasta el .+\. Retirar$/)
    // One that ended has nothing to press.
    expect(rows[2]).toMatch(/^Enlace del .+ Entraron 12\. Venció el [^.]+\.$/)
    const names = all('invitations.withdraw').map((one) => one.getAttribute('aria-label'))
    expect(names[0]).toBe('Retirar: Enlace de hoy')
    expect(new Set(names).size).toBe(2)
  })

  it('test_a_desktop_has_the_same_links_as_a_table', async () => {
    leaveTheDesktop = asDesktop()
    const { host, all, appears } = await visitInside('/tu/invitaciones', withLinks())
    await appears('invitations.link')

    expect([...host.querySelectorAll('thead th')].map((one) => spokenText(one))).toEqual([
      ...['Enlace', 'Han entrado', 'Hasta cuándo', 'Qué hacer'],
    ])
    expect(all('invitations.link')).toHaveLength(3)
    expect(all('invitations.withdraw')).toHaveLength(2)
  })

  it('test_withdrawing_is_asked_once_with_who_loses_the_tree', async () => {
    const { press, says, dialog, sent, find, all } = await visitInside(
      '/tu/invitaciones',
      withLinks()
    )
    await press('invitations.withdraw', 1)
    expect(spokenText(dialog()!.querySelector('h2'))).toBe('¿Retirar este enlace?')
    await says(
      'withdraw.text',
      'Las 6 personas que entraron con él dejan de ver el árbol. También dejan de servir los enlaces que hicieron, y quien entró con ellos deja de verlo.'
    )
    await press('withdraw.keep')
    expect(dialog()).toBeNull()
    expect(document.activeElement).toBe(all('invitations.withdraw')[1])
    expect(sent()).toEqual(['GET /invitations'])

    await press('invitations.withdraw', 1)
    await press('withdraw.confirm')
    await says('invitations.said', 'Listo. Ese enlace ya no abre el árbol.')
    await vi.waitFor(() => expect(all('invitations.withdraw')).toHaveLength(1))
    expect(spokenText(all('invitations.link')[1])).toContain('Entraron 6. Se retiró el')
    expect(sent()).toContain('DELETE /invitations/2')
    // The button that had the focus is gone: the list takes it.
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(find('invitations.rows')!.closest('section'))
    )
  })

  it('test_a_link_that_could_not_be_withdrawn_is_still_open_and_says_so', async () => {
    const { press, says, dialog, server, all } = await visitInside('/tu/invitaciones', withLinks())
    await press('invitations.withdraw')
    server.online = false
    await press('withdraw.confirm')
    await says(
      'withdraw.failed',
      'No hay conexión, así que el enlace sigue abierto. Conéctate y vuelve a intentar.'
    )
    expect(dialog()).not.toBeNull()

    server.online = true
    await press('withdraw.confirm')
    await vi.waitFor(() => expect(all('invitations.withdraw')).toHaveLength(1))
    expect(dialog()).toBeNull()
  })

  it('test_a_link_that_was_already_gone_is_not_a_failure', async () => {
    const { press, server, appears, dialog } = await visitInside('/tu/invitaciones', withLinks())
    await press('invitations.withdraw')
    server.invitations = []
    await press('withdraw.confirm')

    await appears('invitations.empty')
    expect(dialog()).toBeNull()
  })

  it('test_without_links_it_says_what_will_be_here_and_the_link_made_here_appears', async () => {
    const { harness, press, says, appears, dialog, all, find } =
      await visitInside('/tu/invitaciones')
    await says('invitations.empty', /^Todavía no hay enlaces/)
    await press('invitations.invite')
    await appears('invite.copy')
    dialog()!.dispatchEvent(new Event('cancel', { cancelable: true }))
    await harness.fixture.whenStable()

    await vi.waitFor(() => expect(all('invitations.link')).toHaveLength(1))
    expect(document.activeElement).toBe(find('invitations.invite'))
  })

  it.each([
    ['offline', 'No hay conexión Conéctate para ver los enlaces que has hecho.'],
    ['failed', 'No pudimos traer tus enlaces Siguen sirviendo igual.'],
  ])('test_a_list_that_cannot_be_read_says_why_and_offers_another_try: %s', async (why, words) => {
    const { harness, server, press, appears, find } = await visitInside('/tu', withLinks())
    if (why === 'offline') server.online = false
    else server.refusedLinks = { status: 500, code: 'E_ANY' }
    await harness.navigateByUrl('/t/glim/tu/invitaciones')
    expect(spokenText(await appears('invitations.unread'))).toContain(words)

    server.online = true
    server.refusedLinks = null
    await press('invitations.again')
    await appears('invitations.link')
    expect(document.activeElement).toBe(find('invitations.rows')!.closest('section'))
  })

  it('test_a_browser_that_keeps_nothing_says_that_the_list_is_of_this_visit', async () => {
    const setItem = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === 'monkiroots:device-key') throw new DOMException('Blocked', 'SecurityError')
      setItem.call(this, key, value)
    })
    const { appears } = await visitInside('/tu/invitaciones', withLinks())

    expect(spokenText(await appears('invitations.forThisVisit'))).toContain('siguen sirviendo')
  })

  it('test_the_list_shows_no_secret', async () => {
    const { host, press, appears, dialog, harness } = await visitInside('/tu/invitaciones')
    await press('invitations.invite')
    await appears('invite.copy')
    dialog()!.dispatchEvent(new Event('cancel', { cancelable: true }))
    await harness.fixture.whenStable()
    await appears('invitations.link')

    expect(host.innerHTML).not.toContain('mr_in_')
  })
})
