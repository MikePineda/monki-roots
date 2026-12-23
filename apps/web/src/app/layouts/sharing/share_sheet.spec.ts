import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import en from '../../../../public/i18n/en.json'
import es from '../../../../public/i18n/es.json'
import { installFakeCanvas, removeFakeCanvas } from '../../../testing/fake-canvas'
import { installFakeDialog } from '../../../testing/fake-dialog'
import { FACTS, KINDS, other, somebody } from '../../../testing/facts-of-each-kind'
import { i18nTesting } from '../../../testing/i18n-testing'
import { LanguageService } from '../../core/i18n/language.service'
import { CardSharing } from '../../core/sharing/card_sharing'
import type { CardCast } from '../../domain/sharing/card_cast'
import { factShareCard } from '../../domain/sharing/fact_share_card'
import type { ShareCard } from '../../domain/sharing/share_card'
import { ShareButton } from './share_button'
import { ShareSheet } from './share_sheet'

const cast: CardCast = {
  treeName: 'Familia Glimworth',
  viewerIsLiving: false,
  people: new Map([somebody, other].map(({ id, name }) => [id, { as: 'named', name }])),
}
const CARD = factShareCard(FACTS.longest_lived_ancestor, cast, 'es')!

@Component({
  imports: [ShareButton, ShareSheet],
  template: `<app-share-button [card]="card()" /><app-share-sheet />`,
})
class Page {
  readonly card = signal<ShareCard | null>(CARD)
}

describe('sharing a card', () => {
  let saved: { name: string; href: string }[]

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
    installFakeCanvas()
    saved = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      saved.push({ name: this.download, href: this.href })
    })
  })

  afterEach(() => {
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
      'La vida más larga. Según las fechas del árbol, ninguno de mis antepasados vivió más que Quimbo Tarnablix: alrededor de 97 años. Del árbol de la familia · Familia Glimworth.'
    )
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
    expect(rest).toEqual({})
    expect(files!.map(({ name, type }) => [name, type])).toEqual([
      ['dato-familiar.png', 'image/png'],
    ])
    expect(notice()).toBe('')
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
    const { press } = await render({ share, canShare: () => true, clipboard, sendBeacon })
    for (const id of ['open', 'send', 'save', 'copy']) await press(id)

    for (const request of [...asked, sendBeacon]) expect(request).not.toHaveBeenCalled()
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
