import { asDesktop } from '../../../testing/desktop-window'
import { FakeTreeServer, fakeInvitation } from '../../../testing/fake-tree-server'
import { leaveInside, visitInside } from '../../../testing/inviting-visit'
import { spokenText } from '../../../testing/spoken-text'

const DAY = 24 * 60 * 60 * 1000
const days = (count: number) => new Date(Date.now() + count * DAY).toISOString()

function withLinks({ keeper = false } = {}) {
  const server = new FakeTreeServer()
  server.keeper = keeper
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
    // One that ended still keeps inside whoever came in by it.
    expect(rows[2]).toMatch(/^Enlace del .+ Entraron 12\. Venció el .+\. Retirar$/)
    const names = all('invitations.withdraw').map((one) => one.getAttribute('aria-label'))
    expect(names[0]).toBe('Retirar: Enlace de hoy')
    expect(new Set(names).size).toBe(3)
  })

  it('test_a_desktop_has_the_same_links_as_a_table', async () => {
    leaveTheDesktop = asDesktop()
    const { host, all, appears } = await visitInside('/tu/invitaciones', withLinks())
    await appears('invitations.link')

    expect([...host.querySelectorAll('thead th')].map((one) => spokenText(one))).toEqual([
      ...['Enlace', 'Han entrado', 'Hasta cuándo', 'Qué hacer'],
    ])
    expect(all('invitations.link')).toHaveLength(3)
    expect(all('invitations.withdraw')).toHaveLength(3)
  })

  it('test_a_link_that_expired_with_nobody_inside_has_nothing_to_withdraw', async () => {
    const server = new FakeTreeServer()
    const expired = { createdAt: days(-40), expiresAt: days(-10), state: 'expired' as const }
    server.invitations = [
      fakeInvitation({ id: 2, ...expired, usedCount: 2 }),
      fakeInvitation({ id: 1, ...expired }),
    ]
    const { press, says, all, appears } = await visitInside('/tu/invitaciones', server)
    await appears('invitations.link')
    expect(all('invitations.withdraw')).toHaveLength(1)

    await press('invitations.withdraw')
    await says('withdraw.text', /^Con él se ha entrado 2 veces\. Quien entró con él deja de ver/)
    await press('withdraw.confirm')
    await says('invitations.said', 'Listo. Ese enlace ya no abre el árbol.')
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
      'Con él se ha entrado 6 veces. Quien entró con él deja de ver el árbol. También dejan de servir los enlaces que hizo, y quien entró con ellos deja de verlo.'
    )
    await press('withdraw.keep')
    expect(dialog()).toBeNull()
    expect(document.activeElement).toBe(all('invitations.withdraw')[1])
    // Asked again for the count, and nothing was withdrawn.
    expect(sent()).toEqual(['GET /invitations', 'GET /invitations'])

    await press('invitations.withdraw', 1)
    await press('withdraw.confirm')
    await says('invitations.said', 'Listo. Ese enlace ya no abre el árbol.')
    await vi.waitFor(() => expect(all('invitations.withdraw')).toHaveLength(2))
    expect(spokenText(all('invitations.link')[1])).toContain('Entraron 6. Se retiró el')
    expect(sent()).toContain('DELETE /invitations/2')
    // The button that had the focus is gone: the list takes it.
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(find('invitations.rows')!.closest('section'))
    )
  })

  it('test_a_link_that_could_not_be_withdrawn_says_so_and_the_question_stays', async () => {
    const { press, says, dialog, server, all } = await visitInside('/tu/invitaciones', withLinks())
    await press('invitations.withdraw')
    server.online = false
    await press('withdraw.confirm')
    await says(
      'withdraw.failed',
      'No llegó respuesta, así que no sabemos si se retiró. Conéctate y vuelve a intentar.'
    )
    expect(dialog()).not.toBeNull()

    server.online = true
    await press('withdraw.confirm')
    await vi.waitFor(() => expect(all('invitations.withdraw')).toHaveLength(2))
    expect(dialog()).toBeNull()
  })

  it.each([
    [false, 'Pide a quien cuida el árbol que lo retire.'],
    [true, 'Lo puede retirar quien administra el servidor del árbol.'],
  ])(
    'test_a_link_this_device_no_longer_has_is_not_called_withdrawn_and_says_who_can: keeper %s',
    async (keeper, next) => {
      const { press, says, server, appears, dialog, find } = await visitInside(
        '/tu/invitaciones',
        withLinks({ keeper })
      )
      await press('invitations.withdraw')
      // The key of the device changed: the server says 404 and lists none, and the link is open.
      server.invitations = []
      await press('withdraw.confirm')

      await says(
        'invitations.notDone',
        `No pudimos retirar ese enlace y puede seguir abierto: este aparato ya no lo reconoce como suyo. ${next}`
      )
      await appears('invitations.empty')
      expect(dialog()).toBeNull()
      expect(spokenText(find('invitations.said'))).toBe('')
      await press('invitations.invite')
      expect(find('invitations.notDone')).toBeNull()
    }
  )

  it.each([
    ['withdrawn', 'invitations.said', 'Listo. Ese enlace ya no abre el árbol.'],
    ['open', 'invitations.notDone', 'No pudimos retirarlo. Vuelve a intentar en un momento.'],
  ] as const)(
    'test_after_a_refusal_the_list_decides_what_is_said_of_a_link_that_is_%s',
    async (state, where, words) => {
      const { press, says, server, dialog } = await visitInside('/tu/invitaciones', withLinks())
      await press('invitations.withdraw')
      server.goneLinks = [3]
      server.invitations = server.invitations.map((one) =>
        one.id === 3 ? { ...one, state, withdrawnAt: state === 'withdrawn' ? days(0) : null } : one
      )
      await press('withdraw.confirm')

      await says(where, words)
      expect(dialog()).toBeNull()
    }
  )

  it.each(['works', 'fails'])(
    'test_the_question_stays_until_the_withdrawal_that_is_on_its_way_%s',
    async (how) => {
      const { find, appears, says, server, dialog, press } = await visitInside(
        '/tu/invitaciones',
        withLinks()
      )
      const answered = vi.mocked(globalThis.fetch).getMockImplementation()!
      let release!: () => void
      const held = new Promise<void>((resolve) => (release = resolve))
      vi.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
        if (init?.method === 'DELETE') await held
        return answered(input, init)
      })
      await press('invitations.withdraw')
      // The app is not at rest until the answer comes, so nothing here waits for that.
      ;(await appears('withdraw.confirm')).click()
      await says('withdraw.confirm', 'Retirando el enlace…')
      find('withdraw.keep')!.click()
      dialog()!.querySelector('button')!.click()
      dialog()!.dispatchEvent(new Event('cancel', { cancelable: true }))
      await new Promise((resolve) => setTimeout(resolve))
      expect(dialog()).not.toBeNull()

      server.online = how === 'works'
      release()
      if (how === 'works') await says('invitations.said', 'Listo. Ese enlace ya no abre el árbol.')
      else await says('withdraw.failed', /^No llegó respuesta/)
      expect(dialog() === null).toBe(how === 'works')
    }
  )

  it('test_a_withdrawal_that_ends_after_the_page_was_left_breaks_nothing', async () => {
    const { harness, appears, press, server } = await visitInside('/tu/invitaciones', withLinks())
    const answered = vi.mocked(globalThis.fetch).getMockImplementation()!
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    vi.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
      if (init?.method === 'DELETE') await held
      return answered(input, init)
    })
    await press('invitations.withdraw')
    ;(await appears('withdraw.confirm')).click()
    void harness.navigateByUrl('/t/glim/tu')
    await appears('you.invite')
    release()

    // A rejection that nobody catches would fail the run.
    await vi.waitFor(() => expect(server.invitations[0].state).toBe('withdrawn'))
    await harness.fixture.whenStable()
  })

  it('test_the_question_opens_at_once_and_its_count_is_corrected_when_the_list_answers', async () => {
    const { says, server, appears, all, dialog } = await visitInside(
      '/tu/invitaciones',
      withLinks()
    )
    await appears('invitations.withdraw')
    server.invitations = server.invitations.map((one) =>
      one.id === 2 ? { ...one, usedCount: 9 } : one
    )
    const answered = vi.mocked(globalThis.fetch).getMockImplementation()!
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    vi.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
      await held
      return answered(input, init)
    })
    all('invitations.withdraw')[1].click()
    await says('withdraw.text', /^Con él se ha entrado 6 veces/)

    release()
    await says('withdraw.text', /^Con él se ha entrado 9 veces/)
    expect(dialog()).not.toBeNull()
  })

  it('test_a_count_that_cannot_be_read_again_leaves_the_question_and_the_list_as_they_were', async () => {
    const { press, server, find, all, sent } = await visitInside('/tu/invitaciones', withLinks())
    await vi.waitFor(() => expect(all('invitations.withdraw')).toHaveLength(3))
    server.online = false
    await press('invitations.withdraw', 1)
    await vi.waitFor(() => expect(sent()).toHaveLength(2))
    await press('withdraw.keep')

    expect(find('invitations.unread')).toBeNull()
    expect(all('invitations.withdraw')).toHaveLength(3)
  })

  it.each([
    [
      'offline',
      'No llegó respuesta, así que no sabemos si se retiró. Conéctate y vuelve a intentar.',
    ],
    ['failed', 'Algo falló, así que no sabemos si se retiró. Vuelve a intentar en un momento.'],
  ])(
    'test_an_answer_that_was_lost_is_not_called_undone_and_closing_reads_what_became_of_it: %s',
    async (why, words) => {
      const { press, says, find, all } = await visitInside('/tu/invitaciones', withLinks())
      const answered = vi.mocked(globalThis.fetch).getMockImplementation()!
      vi.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
        const response = await answered(input, init)
        if (init?.method !== 'DELETE') return response
        // The server withdrew it, and nobody was told.
        if (why === 'offline') throw new TypeError('fetch failed')
        return new Response(JSON.stringify({ code: 'E_ANY' }), { status: 500 })
      })
      await press('invitations.withdraw')
      await press('withdraw.confirm')
      await says('withdraw.failed', words)

      await press('withdraw.keep')
      await says('invitations.said', 'Listo. Ese enlace ya no abre el árbol.')
      expect(all('invitations.withdraw')).toHaveLength(2)
      // The button that had asked is gone with its link: the list takes the focus.
      await vi.waitFor(() =>
        expect(document.activeElement).toBe(find('invitations.rows')!.closest('section'))
      )
    }
  )

  it('test_without_links_it_says_what_will_be_here_and_the_link_made_here_appears', async () => {
    const { harness, press, says, appears, dialog, all, find } =
      await visitInside('/tu/invitaciones')
    await says('invitations.empty', /^En este aparato no hay enlaces/)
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
