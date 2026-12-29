import en from '../../public/i18n/en.json'
import es from '../../public/i18n/es.json'
import { FakeTreeServer, fakeInvitation } from '../testing/fake-tree-server'
import { fakeDevice, leaveInside, visitInside } from '../testing/inviting-visit'
import { spokenText } from '../testing/spoken-text'
import { LANGUAGES } from './domain/language'

/** Relatives do not know that the tree has a phrase: nothing about inviting may say one. */
const FORBIDDEN =
  /(?<!\p{L})(?:frases?|contraseñas?|claves?|llaves?|secret\p{L}*|c[oó]digos?|passphrases?|passwords?|phrases?|keys?|codes?)(?!\p{L})/iu

interface Texts {
  [key: string]: string | Texts
}
const textsOf = (texts: Texts): string[] =>
  Object.values(texts).flatMap((one) => (typeof one === 'string' ? [one] : textsOf(one)))

describe('what inviting says', () => {
  beforeEach(() => localStorage.clear())
  afterEach(leaveInside)

  it('test_the_rule_finds_the_words_in_both_languages', () => {
    for (const text of ['La frase de la familia', 'tu contraseña', 'the passphrase', 'a key']) {
      expect(text).toMatch(FORBIDDEN)
    }
    expect('Quien lo abre dice quién es').not.toMatch(FORBIDDEN)
  })

  it('test_no_text_of_inviting_mentions_a_passphrase_a_password_or_a_key', () => {
    for (const catalog of [es, en]) {
      const texts = textsOf(catalog.inviting as Texts)
      expect(texts.length).toBeGreaterThan(50)
      expect(texts.filter((text) => FORBIDDEN.test(text))).toEqual([])
    }
  })

  it('test_no_text_about_a_note_does_and_none_says_that_there_is_an_inbox_to_a_guest', () => {
    for (const catalog of [es, en]) {
      const all = textsOf(catalog.note as Texts)
      expect(all.length).toBeGreaterThan(25)
      expect(all.filter((text) => FORBIDDEN.test(text))).toEqual([])
      const { detailForKeeper, readerKeeper, arrivedKeeper, ...forAGuest } = catalog.note
      expect([detailForKeeper, readerKeeper, arrivedKeeper]).toHaveLength(3)
      expect(textsOf(forAGuest as Texts).join(' ')).not.toMatch(/buz[oó]n|inbox/i)
    }
  })

  it.each(LANGUAGES.flatMap((language) => [true, false].map((keeper) => ({ language, keeper }))))(
    'test_no_screen_and_no_message_mentions_one: $language, keeper $keeper',
    async ({ language, keeper }) => {
      const { share, writeText } = fakeDevice('share')
      const server = new FakeTreeServer()
      server.keeper = keeper
      server.invitations = [fakeInvitation({ id: 8, usedCount: 3 })]
      const { host, press, appears, dialog, harness } = await visitInside(
        '/tu/invitaciones',
        server,
        language
      )
      const main = () => host.querySelector('main') ?? host
      const seen = [spokenText(await appears('invitations.link'))]
      const look = () => seen.push(spokenText(main()), spokenText(dialog()), document.title)
      await press('invitations.withdraw')
      look()
      await press('withdraw.keep')
      await press('invitations.invite')
      await press('invite.share')
      await press('invite.copy')
      look()
      dialog()!.dispatchEvent(new Event('cancel', { cancelable: true }))
      await harness.fixture.whenStable()
      server.refusedLinks = { status: 409, code: 'E_TREE_INVITATIONS_FULL' }
      await press('invitations.invite')
      await appears('invite.list')
      look()
      seen.push(share.mock.calls[0][0].text!, writeText.mock.calls[0][0])

      expect(seen.join(' ').length).toBeGreaterThan(500)
      expect(seen.filter((text) => FORBIDDEN.test(text))).toEqual([])
    }
  )
})
