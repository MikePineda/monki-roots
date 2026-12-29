import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import en from '../../../../public/i18n/en.json'
import es from '../../../../public/i18n/es.json'
import { catalogText } from '../../../testing/catalog-text'
import { installFakeCanvas, removeFakeCanvas } from '../../../testing/fake-canvas'
import { installFakeDialog } from '../../../testing/fake-dialog'
import { FACTS, KINDS, other, somebody } from '../../../testing/facts-of-each-kind'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { i18nTesting } from '../../../testing/i18n-testing'
import { LanguageService } from '../../core/i18n/language.service'
import { CardSharing } from '../../core/sharing/card_sharing'
import { TreeQueryEngine } from '../../core/tree/tree_query_engine'
import type { CardCast } from '../../domain/sharing/card_cast'
import { factShareCard, factShareCards } from '../../domain/sharing/fact_share_card'
import { lineShareCard } from '../../domain/sharing/line_share_card'
import { numbersShareCard } from '../../domain/sharing/numbers_share_card'
import { originsShareCard } from '../../domain/sharing/origins_share_card'
import { sayCard, type ShareCard } from '../../domain/sharing/share_card'
import { LONGEST_WAIT_FOR_FONTS } from '../../shared/ui/share-card/share-card-image'
import { ShareButton } from './share_button'
import { ShareSheet } from './share_sheet'

const cast: CardCast = {
  viewerIsLiving: false,
  names: new Map([somebody, other].map(({ id, name }) => [id, name])),
}
const CARD = factShareCard(FACTS.longest_lived_ancestor, cast, 'es')!

@Component({
  imports: [ShareButton, ShareSheet],
  template: `<app-share-button [card]="card()" /><app-share-sheet slug="glimworth" />`,
})
class Page {
  readonly card = signal<ShareCard | null>(CARD)
}

describe('sharing a card', () => {
  let saved: { name: string; href: string }[]
  let canvas: ReturnType<typeof installFakeCanvas>

  async function render(navigator: object = {}) {
    // Keeps what the rest of the app reads, such as the language.
    vi.stubGlobal(
      'navigator',
      Object.assign(Object.create(globalThis.navigator) as object, {
        ...{ share: undefined, canShare: undefined, clipboard: undefined },
        ...navigator,
      })
    )
    TestBed.configureTestingModule({ imports: [i18nTesting()] })
    const fixture = TestBed.createComponent(Page)
    const host = fixture.nativeElement as HTMLElement
    document.body.append(host)
    await fixture.whenStable()
    const find = <T extends HTMLElement = HTMLButtonElement>(id: string) =>
      host.querySelector<T>(`[data-testid="share.${id}"]`)
    const press = async (id: string) => {
      find(id)!.click()
      await fixture.whenStable()
    }
    return { fixture, host, find, press, notice: () => find('notice')?.textContent?.trim() }
  }

  beforeEach(() => {
    localStorage.clear()
    installFakeDialog()
    canvas = installFakeCanvas()
    saved = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      saved.push({ name: this.download, href: this.href })
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    document.body.replaceChildren()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    removeFakeCanvas()
  })

  it('test_a_card_opens_as_the_image_that_will_arrive', async () => {
    const { host, find, press } = await render()
    expect(find('open')!.getAttribute('aria-label')).toBe('Compartir: La vida más larga')
    await press('open')

    expect(host.querySelector('dialog')!.open).toBe(true)
    expect(find('voice')!.textContent!.trim()).toBe('La tarjeta habla por ti.')
    expect(find('card')!.querySelector('img')!.alt).toBe(
      'La vida más larga. Según las fechas del árbol, ninguno de mis antepasados vivió más que Quimbo Tarnablix: alrededor de 97 años. Del árbol de mi familia.'
    )
  })

  it('test_a_card_never_carries_the_name_of_the_tree', async () => {
    const tree = { ...fictionalFamily(), name: 'Mooncrest de Vivaldo, mooncrest.example.com' }
    const engine = new TreeQueryEngine(fictionalSnapshot(tree))
    const viewerId = 'root'
    const line = { branch: 'fathersFather', ranking: 'total' } as const
    const cards = [
      ...factShareCards(engine.answer({ kind: 'cardFacts', viewerId }), 'es').values(),
      lineShareCard(engine.answer({ kind: 'cardLine', viewerId, ...line })!, line, 'es'),
      numbersShareCard(engine.answer({ kind: 'cardNumbers', viewerId }), 'es'),
      originsShareCard({ countries: '3', sentence: 'Tres países.' }),
    ]
    expect(cards.length).toBeGreaterThan(6)
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue()
    const { fixture, find, press } = await render({ clipboard: { writeText } })
    for (const card of cards) {
      canvas.strokes.length = 0
      fixture.componentInstance.card.set(card)
      await fixture.whenStable()
      await press('open')
      await press('copy')
      const painted = canvas.strokes.map(({ text }) => text ?? '').join(' ')
      const alt = find('card')!.querySelector('img')!.alt
      const copied = writeText.mock.lastCall![0]

      expect(painted).toContain('Del árbol de mi familia')
      expect(alt).toMatch(/ Del árbol de mi familia\.$/)
      expect(copied).toMatch(/\nDel árbol de mi familia$/)
      for (const text of [painted, alt, copied]) expect(text).not.toMatch(/mooncrest|vivaldo/i)
    }
  })

  it('test_fonts_that_never_come_leave_the_text', async () => {
    const writeText = vi.fn(async () => undefined)
    const { fixture, find } = await render({ clipboard: { writeText } })
    Object.assign(document.fonts, { load: () => new Promise(() => undefined) })
    vi.useFakeTimers()
    find('open')!.click()
    fixture.detectChanges()
    await vi.advanceTimersByTimeAsync(LONGEST_WAIT_FOR_FONTS - 1)
    fixture.detectChanges()
    expect(find('card')!.textContent).toContain('Preparando la imagen')

    await vi.advanceTimersByTimeAsync(1)
    fixture.detectChanges()
    expect(LONGEST_WAIT_FOR_FONTS).toBe(3000)
    expect(find('card')!.textContent).toContain('No pudimos preparar la imagen')
    expect(find('save')!.disabled).toBe(true)
    find('copy')!.click()
    await vi.advanceTimersByTimeAsync(0)
    fixture.detectChanges()
    expect(writeText).toHaveBeenCalledOnce()
    expect(find('notice')!.textContent).toContain('Texto copiado.')
  })

  it('test_what_may_not_be_shared_has_no_button', async () => {
    const { fixture, find } = await render()
    fixture.componentInstance.card.set(null)
    await fixture.whenStable()

    expect(find('open')).toBeNull()
  })

  it('test_without_the_share_api_the_image_can_still_be_saved', async () => {
    const { find, press } = await render()
    await press('open')

    expect(find('send')).toBeNull()
    expect(find('save')!.disabled).toBe(false)
    await press('save')
    expect(saved).toEqual([{ name: 'dato-familiar.png', href: 'blob:card' }])
  })

  it('test_a_device_that_shares_files_gets_the_image', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue()
    const { press, notice } = await render({ share, canShare: () => true })
    await press('open')
    await press('send')

    expect(share).toHaveBeenCalledOnce()
    const [{ files, ...rest }] = share.mock.calls[0]
    expect(rest).toEqual({ text: 'Mira lo que encontré en el árbol de la familia.' })
    expect(rest).not.toHaveProperty('url')
    expect(files!.map(({ name, type }) => [name, type])).toEqual([
      ['dato-familiar.png', 'image/png'],
    ])
    expect(notice()).toBe('')
  })

  it('test_only_the_image_is_shared', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue()
    // The sender turned the text off, or the device takes no text beside a file.
    const { find, press } = await render({ share, canShare: () => true })
    await press('open')
    await press('text')
    expect(find('text')!.getAttribute('aria-checked')).toBe('false')
    await press('send')

    expect(Object.keys(share.mock.calls[0][0])).toEqual(['files'])
  })

  it('test_a_device_that_takes_no_text_still_gets_the_image', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue()
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue()
    const canShare = ({ text }: ShareData) => text === undefined
    const { find, press } = await render({ share, canShare, clipboard: { writeText } })
    await press('open')
    await press('send')

    expect(Object.keys(share.mock.calls[0][0])).toEqual(['files'])
    expect(find('text')).toBeNull()
    expect(find('textStays')!.textContent).toContain('Copia el texto')
    await press('copyMessage')
    expect(writeText).toHaveBeenCalledWith(es.share.message)
  })

  it('test_the_link_is_in_the_message_and_never_in_the_image', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue()
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue()
    const { find, press } = await render({ share, canShare: () => true, clipboard: { writeText } })
    await press('open')
    expect(find('link')!.getAttribute('aria-checked')).toBe('false')
    expect(find('address')).toBeNull()

    await press('link')
    await press('send')
    await press('copyMessage')
    const address = `${location.origin}/t/glimworth`
    expect(share.mock.calls[0][0]).toEqual({
      files: [expect.any(File)],
      text: `${es.share.message}\n${address}`,
    })
    expect(writeText).toHaveBeenLastCalledWith(`${es.share.message}\n${address}`)

    await press('copy')
    const painted = canvas.strokes.map(({ text }) => text ?? '').join(' ')
    const alt = find('card')!.querySelector('img')!.alt
    for (const text of [painted, alt, writeText.mock.lastCall![0]]) {
      expect(text).not.toMatch(/http|glimworth|localhost|\/t\//i)
    }
  })

  it('test_the_format_is_chosen_once_for_every_card', async () => {
    const { fixture, host, find, press } = await render()
    await press('open')
    const height = () => find('card')!.querySelector('img')!.getAttribute('height')
    expect(height()).toBe('1350')

    await press('format.story')
    expect(height()).toBe('1920')
    host.querySelector('dialog')!.querySelector('button')!.click()
    await fixture.whenStable()
    await press('open')
    expect(height()).toBe('1920')
  })

  const setOf = (count: number) =>
    KINDS.slice(0, count).map((kind) =>
      sayCard(factShareCard(FACTS[kind], cast, 'es')!, (text) => catalogText(text, 'es'))
    )

  it('test_a_set_goes_at_once_when_the_device_takes_several_files', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue()
    const { fixture, find, press } = await render({ share, canShare: () => true })
    TestBed.inject(CardSharing).open(...setOf(3))
    await fixture.whenStable()
    expect(find('position')!.textContent!.trim()).toBe('Tarjeta 1 de 3')
    expect(find('sendAll')!.textContent!.trim()).toBe('Compartir las 3')
    await press('sendAll')

    const [{ files }] = share.mock.calls[0]
    expect(files!.map(({ name }) => name)).toEqual([
      ...['dato-familiar-1.png', 'dato-familiar-2.png', 'dato-familiar-3.png'],
    ])
  })

  it('test_a_card_that_cannot_be_drawn_does_not_keep_the_others', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue()
    const { fixture, host, find, press } = await render({ share, canShare: () => true })
    const load = document.fonts.load.bind(document.fonts)
    Object.assign(document.fonts, {
      load: async (font: string, text: string) => (text.includes('Rota') ? [] : load(font, text)),
    })
    const [first, second, third] = setOf(3)
    const open = async (...cards: (typeof first)[]) => {
      TestBed.inject(CardSharing).open(...cards)
      await fixture.whenStable()
    }
    await open(first, { ...second, headline: 'Rota' }, third)

    expect(host.querySelectorAll('[data-failed]')).toHaveLength(1)
    expect(find('sendAll')!.disabled).toBe(false)
    expect(find('sendAll')!.textContent!.trim()).toBe('Compartir las 2 que se pudieron preparar')
    await press('sendAll')
    expect(share.mock.calls[0][0].files!.map(({ name }) => name)).toEqual([
      ...['dato-familiar-1.png', 'dato-familiar-2.png'],
    ])

    await open({ ...first, headline: 'Rota' }, { ...second, headline: 'Rota' })
    expect(find('sendAll')!.disabled).toBe(true)
  })

  it('test_a_saved_image_has_an_address_for_a_minute_and_none_once_the_tree_closes', async () => {
    const { fixture, press } = await render()
    let count = 0
    vi.mocked(URL.createObjectURL).mockImplementation(() => `blob:${++count}`)
    const revoked = () => vi.mocked(URL.revokeObjectURL).mock.calls.map(([address]) => address)
    await press('open')
    await press('save')
    const address = saved[0].href
    expect(revoked()).not.toContain(address)
    // A browser may read it late, after the sheet is closed.
    TestBed.inject(CardSharing).close()
    await fixture.whenStable()
    expect(revoked()).not.toContain(address)

    await press('open')
    await press('save')
    fixture.destroy()
    expect(revoked()).toEqual(expect.arrayContaining([address, saved[1].href]))
    expect(saved[1].href).not.toBe(address)
  })

  it('test_a_set_goes_one_by_one_otherwise', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue()
    const canShare = ({ files }: ShareData) => files!.length === 1
    const { fixture, find, press } = await render({ share, canShare })
    TestBed.inject(CardSharing).open(...setOf(2))
    await fixture.whenStable()
    expect(find('sendAll')).toBeNull()

    await press('send')
    expect(share.mock.calls[0][0].files).toHaveLength(1)
    // The next one is ready to go.
    expect(find('position')!.textContent!.trim()).toBe('Tarjeta 2 de 2')
    await press('send')
    expect(find('position')!.textContent!.trim()).toBe('Tarjeta 2 de 2')
    await press('previous')
    expect(find('previous')!.disabled).toBe(true)
  })

  it.each([
    ['AbortError', ''],
    ['NotAllowedError', 'No se pudo compartir. Puedes guardar la imagen y mandarla tú.'],
  ])('test_a_dismissed_share_is_not_an_error: %s', async (name, said) => {
    const share = () => Promise.reject(new DOMException('no', name))
    const { host, find, press, notice } = await render({ share, canShare: () => true })
    await press('open')
    await press('send')

    expect(notice()).toBe(said)
    expect(host.querySelector('dialog')!.open).toBe(true)
    expect(find('send')!.disabled).toBe(false)
    await press('save')
    expect(saved).toHaveLength(1)
  })

  it('test_the_text_of_the_card_can_be_copied', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue()
    const { press, notice } = await render({ clipboard: { writeText } })
    await press('open')
    await press('copy')

    expect(writeText.mock.calls[0][0].split('\n')).toHaveLength(3)
    expect(notice()).toBe('Texto copiado.')
  })

  it('test_an_image_that_cannot_be_drawn_leaves_the_text', async () => {
    Object.assign(document.fonts, { load: async () => [] })
    const writeText = vi.fn(async () => undefined)
    const { find, press } = await render({
      ...{ clipboard: { writeText }, share: vi.fn(), canShare: () => true },
    })
    await press('open')

    expect(find('card')!.textContent).toContain('No pudimos preparar la imagen')
    expect(find('save')!.disabled).toBe(true)
    expect(find('send')!.disabled).toBe(true)
    await press('copy')
    expect(writeText).toHaveBeenCalledOnce()
  })

  it('test_building_a_card_makes_no_network_request', async () => {
    const asked = [vi.spyOn(globalThis, 'fetch'), vi.spyOn(XMLHttpRequest.prototype, 'send')]
    const share = async () => undefined
    const clipboard = { writeText: async () => undefined }
    const sendBeacon = vi.fn()
    // Nor does it make an element, an image or a font with an address to load.
    const made = vi.spyOn(document, 'createElement')
    const loaded = vi.spyOn(HTMLImageElement.prototype, 'src', 'set')
    const fontFace = vi.fn()
    vi.stubGlobal('FontFace', fontFace)
    const { press } = await render({ share, canShare: () => true, clipboard, sendBeacon })
    for (const id of ['open', 'send', 'save', 'copy']) await press(id)

    for (const request of [...asked, sendBeacon, fontFace]) {
      expect(request).not.toHaveBeenCalled()
    }
    expect(loaded.mock.calls).toEqual([['blob:card']])
    expect(saved.map(({ href }) => href)).toEqual(['blob:card'])
    const tags = made.mock.calls.map(([tag]) => tag)
    expect(tags).toContain('canvas')
    for (const tag of ['link', 'script', 'style', 'iframe']) expect(tags).not.toContain(tag)
  })

  it('test_the_card_covers_the_page_as_a_sheet_on_a_phone_and_a_dialog_on_a_desktop', async () => {
    const { host, press } = await render()
    await press('open')
    const dialog = host.querySelector('rt-dialog dialog')!

    expect(document.activeElement).toBe(dialog.querySelector('h2'))
    expect(dialog.querySelector('h2')!.textContent).toBe('Compartir con la familia')
    // A desktop names the key; a phone has none to name.
    const words = [...dialog.querySelector('button')!.querySelectorAll('span')]
    expect(words.map((one) => one.textContent?.trim())).toEqual(['Cerrar', 'Cerrar (Esc)'])
  })

  it('test_the_file_name_never_names_a_person', async () => {
    expect([es.share.fileName, en.share.fileName]).toEqual(['dato-familiar.png', 'family-fact.png'])
    const { fixture, find, press } = await render()
    for (const kind of KINDS) {
      fixture.componentInstance.card.set(factShareCard(FACTS[kind], cast, 'es'))
      await fixture.whenStable()
      await press('open')
      await press('save')
      find('open')!
        .closest('app-share-button')!
        .nextElementSibling!.querySelector('button')!
        .click()
      await fixture.whenStable()
    }
    expect(saved).toHaveLength(KINDS.length)
    TestBed.inject(LanguageService).choose('en')
    await fixture.whenStable()
    await press('open')
    await press('save')

    expect(new Set(saved.map(({ name }) => name))).toEqual(
      new Set(['dato-familiar.png', 'family-fact.png'])
    )
  })

  it('test_the_focus_goes_back_to_the_button_that_opened_the_card', async () => {
    const { fixture, host, find, press } = await render()
    await press('open')
    host
      .querySelector('dialog')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: false }))
    await fixture.whenStable()

    expect(host.querySelector('dialog')!.open).toBe(false)
    expect(document.activeElement).toBe(find('open'))
    expect(TestBed.inject(CardSharing).card()).toBeNull()
  })

  it('test_a_tree_that_closes_takes_its_card_with_it', async () => {
    const { fixture, press } = await render()
    await press('open')
    fixture.destroy()

    expect(TestBed.inject(CardSharing).card()).toBeNull()
  })
})
