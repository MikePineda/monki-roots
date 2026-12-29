import en from '../../public/i18n/en.json'
import es from '../../public/i18n/es.json'
import { asDesktop } from '../testing/desktop-window'
import { ENTRY, openLink, visitedServer } from '../testing/entry-visit'
import { leaveInside } from '../testing/inviting-visit'
import { FORBIDDEN, textsOf, type Texts } from '../testing/secret-words'
import { spokenText } from '../testing/spoken-text'
import { LANGUAGES } from './domain/language'

const INBOX = /buz[oó]n|inbox/i
/** What the keeper alone is told: notes arrive somewhere. */
const NOTES = /(?<!\p{L})(?:avisos?|notas?|notes?)(?!\p{L})/iu
const ONLY_LOOKING = /solo (?:quiero mirar|miras)|just (?:want to )?look/i

/** Everything an element says, seen or read aloud. */
const wordsOf = (host: HTMLElement) =>
  [
    spokenText(host),
    ...[...host.querySelectorAll('[aria-label], [title], [placeholder], [alt]')].flatMap((one) =>
      ['aria-label', 'title', 'placeholder', 'alt'].map((name) => one.getAttribute(name) ?? '')
    ),
    document.title,
  ].join(' ')

/** What brings somebody from the name they typed to the end of the questions. */
const ENDINGS = {
  'somebody of the tree': ['entry.name.candidate', 'entry.confirm.yes'],
  'the child of a couple': ['entry.name.parents', 'entry.confirm.yes'],
  'nobody of the tree': ['entry.name.notHere', 'entry.people.nobody', 'entry.words.next'],
}

describe('what somebody who came by a link reads', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  afterEach(leaveInside)

  it('test_no_text_of_coming_in_has_one_of_those_words', () => {
    for (const catalog of [es, en]) {
      const texts = [
        ...textsOf(catalog.entry as Texts),
        ...[catalog.more.closeDetailGuest, catalog.topLine.drawnFrom],
        ...textsOf(catalog.you as Texts),
      ]
      expect(texts.length).toBeGreaterThan(120)
      expect(texts.filter((text) => FORBIDDEN.test(text))).toEqual([])
      const entry = textsOf(catalog.entry as Texts).join(' ')
      expect(entry).not.toMatch(INBOX)
      expect(entry).not.toMatch(ONLY_LOOKING)
    }
  })

  it('test_closing_the_tree_promises_a_guest_only_that_the_data_of_the_family_goes', () => {
    // The device goes on knowing that it came in by a link, or their way back would be the door.
    expect(es.more.closeDetailGuest).toMatch(
      /^Los datos de la familia se borran de este dispositivo\./
    )
    expect(en.more.closeDetailGuest).toMatch(/^The family’s data is erased from this device\./)
  })

  it.each(LANGUAGES)('test_no_screen_of_the_whole_visit_does: %s', async (language) => {
    const server = visitedServer()
    server.entryLink = { status: 500, code: 'E_FAILED' }
    const visit = await openLink({ server, language })
    const { host, appears, press, type, says, back } = visit
    const seen: string[] = []
    const look = async (id: string) => {
      await appears(id)
      seen.push(wordsOf(host))
    }
    await look('entry.welcome')
    await press('entry.enter')
    await says('entry.problem', /\w/)
    await look('entry.welcome')
    server.entryLink = 'open'
    await press('entry.enter')
    await look('entry.side')
    await press('entry.side.both')
    await look('entry.name')
    await type('entry.name.field', 'Tavrik Glimworth Skrindle')
    await look('entry.name.candidate')
    await press('entry.name.candidate')
    await look('entry.confirm')
    await back()
    await press('entry.name.notHere')
    await look('entry.people.one')
    await press('entry.people.one', 1)
    await look('entry.kinship')
    await back()
    await type('entry.people.field', 'Fenna')
    await says('entry.people.one', /Fenna/)
    await press('entry.people.one')
    await press('entry.kinship.grandmother')
    await look('entry.through')
    await press('entry.through.mm')
    await look('entry.partner')
    await back()
    await back()
    await press('entry.kinship.other')
    await look('entry.words')
    await type('entry.words.field', 'Bla')
    await press('entry.words.next')
    await says('entry.title', /\w/)
    await look('entry.result.words')
    await press('entry.result.enter')
    await look('topLine')
    await visit.harness.navigateByUrl('/t/glim/tu')
    await look('you.told')
    await press('you.close')
    await look('entry.again')

    expect(seen).toHaveLength(15)
    for (const pattern of [FORBIDDEN, INBOX, ONLY_LOOKING]) {
      expect(seen.filter((text) => pattern.test(text))).toEqual([])
    }
  })

  it('test_no_text_of_the_tour_that_a_guest_may_read_has_one_either', () => {
    for (const { tour } of [es, en]) {
      const { keeper, ...you } = tour.you
      expect(keeper).not.toBe('')
      const texts = textsOf({ ...tour, you } as Texts)
      expect(texts.length).toBeGreaterThan(30)
      for (const pattern of [FORBIDDEN, INBOX, NOTES, ONLY_LOOKING]) {
        expect(texts.filter((text) => pattern.test(text))).toEqual([])
      }
    }
  })

  it.each(
    LANGUAGES.flatMap((language) =>
      (['phone', 'desktop'] as const).flatMap((size) =>
        Object.entries(ENDINGS).map(([who, presses]) => ({ language, size, who, presses }))
      )
    )
  )(
    'test_no_step_of_the_tour_does: $language, $size, $who',
    async ({ language, size, presses }) => {
      const asPhone = size === 'desktop' ? asDesktop() : () => undefined
      try {
        const { press, comeIn, type, appears, dialog } = await openLink({ language })
        const { done, count } = (language === 'es' ? es : en).tour
        await comeIn()
        await type('entry.name.field', 'Tavrik Glimworth Skrindle')
        for (const id of presses) await press(id)
        await press('entry.result.tour')
        const seen: string[] = []
        for (const step of [1, 2, 3, 4, 5]) {
          const place = count.replace('{{step}}', `${step}`).replace('{{total}}', '5')
          await vi.waitFor(() => expect(spokenText(dialog())).toContain(place))
          seen.push(wordsOf(dialog()!))
          await press('tour.next')
        }
        expect(seen[4]).toContain(done)
        await appears('cover.fact')

        for (const pattern of [FORBIDDEN, INBOX, NOTES, ONLY_LOOKING]) {
          expect(seen.filter((text) => pattern.test(text))).toEqual([])
        }
      } finally {
        asPhone()
      }
    }
  )

  it.each(LANGUAGES)('test_neither_does_a_link_that_opens_nothing: %s', async (language) => {
    const server = visitedServer()
    server.entryLink = 'closed'
    const { host, press, appears } = await openLink({ server, language })
    await press('entry.enter')
    await appears('entry.closed')

    expect(wordsOf(host)).not.toMatch(FORBIDDEN)
    expect(ENTRY).not.toMatch(FORBIDDEN)
  })
})
