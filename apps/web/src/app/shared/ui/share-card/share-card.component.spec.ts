import { TestBed } from '@angular/core/testing'
import { installFakeCanvas, removeFakeCanvas } from '../../../../testing/fake-canvas'
import type { ShareCardContent } from './share-card-layout'
import { LONGEST_WAIT_FOR_FONTS } from './share-card-image'
import { RtShareCardComponent } from './share-card.component'

const CONTENT: ShareCardContent = {
  headline: 'La vida más larga',
  figure: '1,284',
  lines: ['Nadie vivió más que Quimbo Tarnablix.'],
  origin: 'Del árbol de mi familia',
}

describe('RtShareCardComponent', () => {
  let canvas: ReturnType<typeof installFakeCanvas>

  async function render(content = CONTENT) {
    const fixture = TestBed.createComponent(RtShareCardComponent)
    fixture.componentRef.setInput('content', content)
    fixture.componentRef.setInput('alt', 'Todo el texto')
    fixture.componentRef.setInput('loadingLabel', 'Preparando')
    fixture.componentRef.setInput('failedLabel', 'No se pudo')
    await fixture.whenStable()
    return { fixture, host: fixture.nativeElement as HTMLElement }
  }

  beforeEach(() => {
    canvas = installFakeCanvas()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    removeFakeCanvas()
    document.documentElement.removeAttribute('data-theme')
  })

  it.each(['light', 'dark'])(
    'test_a_card_is_always_drawn_in_the_paper_theme: %s',
    async (theme) => {
      document.documentElement.dataset['theme'] = theme
      const { host } = await render()

      expect(host.querySelector('img')).not.toBeNull()
      const colours = new Set(canvas.strokes.map(({ colour }) => colour))
      expect([...colours].sort()).toEqual([
        'light var(--hairline)',
        'light var(--ink-1)',
        'light var(--ink-2)',
        'light var(--surface-0)',
      ])
    }
  )

  it('test_the_image_has_the_whole_text_as_its_alternative', async () => {
    const { fixture, host } = await render()

    expect(host.querySelector('img')?.alt).toBe('Todo el texto')
    expect(host.querySelector('img')?.getAttribute('src')).toBe('blob:card')
    expect(fixture.componentInstance.image()?.type).toBe('image/png')
    fixture.destroy()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card')
  })

  // A card keeps the two faces of the atlas, whatever the app itself is set in.
  it('test_a_card_waits_for_its_own_two_fonts', async () => {
    await render()

    for (const family of ['--family-card-serif', '--family-card-sans']) {
      expect(canvas.fontsAsked.some((font) => font.endsWith(family))).toBe(true)
    }
    const drawn = canvas.strokes.flatMap(({ text, font }) => (text ? font : []))
    expect(drawn.filter((font) => !/--family-card-(serif|sans)$/.test(font))).toEqual([])
  })

  it('test_without_the_fonts_nothing_is_drawn', async () => {
    Object.assign(document.fonts, { load: () => Promise.reject(new Error('offline')) })
    const { fixture, host } = await render()

    expect(canvas.strokes).toEqual([])
    expect(host.querySelector('img')).toBeNull()
    expect(host.textContent).toContain('No se pudo')
    expect(fixture.componentInstance.image()).toBeNull()
  })

  // A slow phone that draws several cards is busy with the first ones for longer than the
  // limit, and the answer that the fonts are there waits behind them.
  it('test_a_card_whose_time_went_in_drawing_others_is_drawn_when_its_fonts_are_there', async () => {
    vi.useFakeTimers()
    try {
      Object.assign(document.fonts, { load: () => new Promise(() => undefined), check: () => true })
      const drawn = render()
      // It begins to wait a moment after it is in the page.
      await vi.advanceTimersByTimeAsync(LONGEST_WAIT_FOR_FONTS + 100)
      const { host } = await drawn

      expect(host.querySelector('[data-failed]')).toBeNull()
      expect(host.querySelector('img')).not.toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('test_a_card_asks_for_all_its_faces_at_once', async () => {
    const asked: string[] = []
    Object.assign(document.fonts, {
      load: (font: string) => {
        asked.push(font)
        return new Promise(() => undefined)
      },
    })
    const fixture = TestBed.createComponent(RtShareCardComponent)
    for (const [name, value] of Object.entries({ content: CONTENT, alt: '', loadingLabel: '' })) {
      fixture.componentRef.setInput(name, value)
    }
    fixture.componentRef.setInput('failedLabel', '')
    fixture.detectChanges()

    // One after the other, the second file is not even on its way until the first one is here.
    await vi.waitFor(() => expect(asked).toHaveLength(5))
    fixture.destroy()
  })

  it('test_a_card_that_gave_up_is_drawn_when_its_fonts_arrive_after_all', async () => {
    vi.useFakeTimers()
    try {
      const arrive: (() => void)[] = []
      const load = document.fonts.load.bind(document.fonts)
      Object.assign(document.fonts, {
        load: () => new Promise((resolve) => arrive.push(() => resolve([{}] as never))),
      })
      const rendered = render()
      await vi.advanceTimersByTimeAsync(LONGEST_WAIT_FOR_FONTS + 200)
      const { fixture, host } = await rendered
      expect(host.textContent).toContain('No se pudo')

      Object.assign(document.fonts, { load })
      arrive.forEach((now) => now())
      await vi.advanceTimersByTimeAsync(200)
      await fixture.whenStable()

      expect(host.querySelector('[data-failed]')).toBeNull()
      expect(host.querySelector('img')).not.toBeNull()
      expect(fixture.componentInstance.hasFailed()).toBe(false)
      expect(fixture.componentInstance.image()).not.toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('test_the_digits_of_a_number_have_one_width', async () => {
    await render()
    const alone = canvas.strokes.flatMap(({ text }) => (text?.length === 1 ? text : []))

    expect(alone.join('')).toBe('1,284')
  })

  it('test_a_story_is_a_taller_image', async () => {
    const { fixture, host } = await render()
    const sizeOf = () =>
      ['width', 'height'].map((side) => host.querySelector('img')?.getAttribute(side))
    expect(sizeOf()).toEqual(['1080', '1350'])

    fixture.componentRef.setInput('format', 'story')
    await fixture.whenStable()
    expect(sizeOf()).toEqual(['1080', '1920'])
  })

  it('test_a_drawing_uses_the_inks_of_the_paper_and_never_the_accent', async () => {
    document.documentElement.dataset['theme'] = 'dark'
    await render({ ...CONTENT, figure: null, drawing: { kind: 'fan', generations: 5, known: [2] } })
    const colours = canvas.strokes.map(({ colour }) => colour)

    expect(colours.length).toBeGreaterThan(62)
    for (const colour of colours)
      expect(colour).toMatch(/^light var\(--(ink|hairline|surface|ramp)/)
  })
})
