import { FakeTreeServer } from '../../../testing/fake-tree-server'
import { fakeDevice, leaveInside, visitInside } from '../../../testing/inviting-visit'
import { spokenText } from '../../../testing/spoken-text'
import { FAKE_SECRET } from '../../../testing/visitor-requests'
import { livingLinkKey } from '../../core/visitor/living_link_store'
import type { Language } from '../../domain/language'

const ADDRESS = () => `${location.origin}/t/glim/invitacion#${FAKE_SECRET}`
const refusing = (status: number, code: string, retryAfter?: number) => {
  const server = new FakeTreeServer()
  server.refusedLinks = { status, code, ...(retryAfter !== undefined && { retryAfter }) }
  return server
}

describe('InviteSheet', () => {
  beforeEach(() => localStorage.clear())
  afterEach(leaveInside)

  const messages: [Language, RegExp][] = [
    [
      'es',
      /^Este es el árbol de nuestra familia\. Para verlo, toca el enlace y di quién eres\. Es solo para la familia y sirve hasta el \d+ de [a-z]+\.$/,
    ],
    [
      'en',
      /^This is our family tree\. To see it, tap the link and say who you are\. It is only for the family and works until [A-Z][a-z]+ \d+\.$/,
    ],
  ]
  it.each(messages)(
    'test_one_press_has_a_link_ready_and_shares_a_short_message_with_it: %s',
    async (language, words) => {
      const { share, writeText } = fakeDevice('share')
      const { press, appears, sent } = await visitInside('/tu', undefined, language)
      await press('you.invite')
      await appears('invite.share')
      expect(sent()).toEqual(['POST /invitations'])

      await press('invite.share')
      expect(share).toHaveBeenCalledOnce()
      const handed = share.mock.calls[0][0]
      // A text alone, with the link on its last line: no field that an app would send instead.
      expect(Object.keys(handed)).toEqual(['text'])
      const [message, address, ...rest] = handed.text!.split('\n')
      expect(message).toMatch(words)
      expect([address, ...rest]).toEqual([ADDRESS()])

      await press('invite.copy')
      expect(writeText).toHaveBeenCalledExactlyOnceWith(handed.text)
    }
  )

  it('test_it_asks_nobody_whom_they_invite_and_says_what_the_link_does', async () => {
    fakeDevice('share')
    const { press, appears, says, dialog } = await visitInside('/tu')
    await press('you.invite')
    await appears('invite.share')

    expect(dialog()!.querySelectorAll('input, select, textarea, [aria-pressed]')).toHaveLength(0)
    await says('invite.status', 'El enlace está listo.')
    await says('invite.lasts', /^Vale 30 días: hasta el \d+ de [a-z]+\.$/)
    await says('invite.uses', 'Sirve para 50 entradas.')
    await says(
      'invite.note',
      'Quien tenga el enlace puede entrar: mándalo solo a tu familia. Lo puedes retirar cuando quieras.'
    )
  })

  it('test_who_gets_the_names_is_said_to_whoever_keeps_the_tree_and_to_anybody_else', async () => {
    const server = new FakeTreeServer()
    const guest = await visitInside('/tu', server)
    await guest.press('you.invite')
    await guest.appears('invite.copy')
    expect(spokenText(guest.dialog())).toContain('y le llega a quien cuida el árbol.')
  })

  it('test_the_keeper_is_told_that_the_names_come_to_them', async () => {
    const server = new FakeTreeServer()
    server.keeper = true
    const keeper = await visitInside('/tu', server)
    await keeper.press('you.invite')
    await keeper.appears('invite.copy')
    expect(spokenText(keeper.dialog())).toContain('y te llega a ti.')
  })

  it('test_the_same_device_gets_the_same_link_from_any_page', async () => {
    const { share } = fakeDevice('share')
    const { harness, press, says, server, sent, dialog } = await visitInside('/tu')
    await press('you.invite')
    await press('invite.share')
    dialog()!.dispatchEvent(new Event('cancel', { cancelable: true }))
    await harness.fixture.whenStable()
    server.invitations = server.invitations.map((one) => ({ ...one, usedCount: 2 }))

    await harness.navigateByUrl('/t/glim/persona/grandpa')
    await press('person.invite')
    await press('invite.share')
    expect(share.mock.calls[1]).toEqual(share.mock.calls[0])
    await says('invite.uses', 'Han entrado 2 de 50.')
    expect(sent()).toEqual(['POST /invitations', 'GET /invitations'])
  })

  it('test_the_link_is_on_the_screen_only_when_the_device_could_not_copy_it', async () => {
    fakeDevice('nothing')
    const { host, find, press, says, appears } = await visitInside('/tu')
    await press('you.invite')
    await appears('invite.copy')
    // There is nothing to share with: one button, and nothing dead beside it.
    expect(find('invite.share')).toBeNull()
    expect(host.innerHTML).not.toContain('mr_in_')

    await press('invite.copy')
    await says('invite.handed', 'No pudimos copiarlo. Selecciona este enlace y cópialo tú:')
    await says('invite.address', ADDRESS())
    const { [livingLinkKey('glim')]: own, ...rest } = { ...localStorage }
    expect(own).toContain('mr_in_')
    for (const place of [location.href, document.title, JSON.stringify(rest)]) {
      expect(place).not.toContain('mr_in_')
    }
  })

  it('test_a_link_that_was_copied_is_said_and_closing_takes_it_out_of_the_page', async () => {
    fakeDevice('copy')
    const { harness, host, find, press, says, dialog } = await visitInside('/tu')
    await press('you.invite')
    await press('invite.copy')
    await says('invite.handed', 'Copiado. Ahora pégalo en el chat de tu familia.')

    dialog()!.dispatchEvent(new Event('cancel', { cancelable: true }))
    await harness.fixture.whenStable()
    expect(dialog()).toBeNull()
    expect(host.innerHTML).not.toContain('mr_in_')
    expect(document.activeElement).toBe(find('you.invite'))
  })

  it('test_a_share_that_fails_says_to_copy_and_one_that_is_dismissed_says_nothing', async () => {
    const { share } = fakeDevice('share')
    const { press, says } = await visitInside('/tu')
    await press('you.invite')
    share.mockRejectedValueOnce(new DOMException('no', 'AbortError'))
    await press('invite.share')
    await says('invite.handed', '')
    // A second press while the sheet of the device is open.
    share.mockRejectedValueOnce(new DOMException('no', 'InvalidStateError'))
    await press('invite.share')
    await says('invite.handed', '')

    share.mockRejectedValueOnce(new DOMException('no', 'NotAllowedError'))
    await press('invite.share')
    await says('invite.handed', 'No se pudo compartir. Copia el enlace y mándalo tú.')
  })

  const refusals: [string, FakeTreeServer, boolean, RegExp, string][] = [
    [
      'too many in an hour',
      refusing(429, 'E_TOO_MANY_INVITATIONS', 600),
      true,
      /siguen sirviendo\. Podrás hacer otro en 10 minutos\.$/,
      'invite.list',
    ],
    [
      'the day of the guests is spent',
      refusing(429, 'E_TOO_MANY_GUEST_INVITATIONS', 50_000),
      false,
      /Podrás hacer otro en 14 horas\.$/,
      'invite.list',
    ],
    [
      'the tree is full',
      refusing(409, 'E_TREE_INVITATIONS_FULL'),
      true,
      /^Ya hay demasiados enlaces abiertos\. Retira uno/,
      'invite.list',
    ],
    [
      'the guests are full',
      refusing(409, 'E_GUEST_INVITATIONS_FULL'),
      false,
      /pide a quien te invitó que mande el suyo\.$/,
      'invite.list',
    ],
    ['the server failed', refusing(500, 'E_ANY'), false, /^No pudimos preparar/, 'invite.again'],
  ]
  it.each(refusals)(
    'test_when_%s_it_says_so_with_what_to_do_next',
    async (_, server, keeper, words, next) => {
      server.keeper = keeper
      const { press, says, appears, find } = await visitInside('/tu', server)
      await press('you.invite')
      await says('invite.status', words)

      await appears(next)
      expect(find('invite.copy')).toBeNull()
    }
  )

  it('test_without_a_connection_it_says_so_and_another_try_makes_the_link', async () => {
    const { press, says, appears, server } = await visitInside('/tu')
    server.online = false
    await press('you.invite')
    await says('invite.status', 'No hay conexión. Conéctate y vuelve a intentar.')

    server.online = true
    await press('invite.again')
    await appears('invite.copy')
    await says('invite.status', 'El enlace está listo.')
  })

  it('test_a_link_that_arrives_after_the_sheet_was_closed_is_the_one_of_the_next_time', async () => {
    const { host, find, press, appears, says, dialog, sent } = await visitInside('/tu')
    const answered = vi.mocked(globalThis.fetch).getMockImplementation()!
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    vi.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
      if (init?.method === 'POST') await held
      return answered(input, init)
    })
    // The app is not at rest until the answer comes, so nothing here waits for that.
    ;(await appears('you.invite')).click()
    await vi.waitFor(() => expect(dialog()).not.toBeNull())
    await says('invite.status', 'Preparando el enlace…')
    expect(find('invite.copy')).toBeNull()
    dialog()!.dispatchEvent(new Event('cancel', { cancelable: true }))
    await vi.waitFor(() => expect(dialog()).toBeNull())
    release()
    await vi.waitFor(() => expect(sent()).toEqual(['POST /invitations']))
    expect(host.innerHTML).not.toContain('mr_in_')

    await press('you.invite')
    await appears('invite.copy')
    expect(sent().filter((one) => one.startsWith('POST'))).toHaveLength(1)
  })
})
