import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { installFakeDialog } from '../../../../testing/fake-dialog'
import { tourPiece } from './tour-piece'
import { RtTourComponent, type TourStepWords } from './tour.component'

const STEPS: TourStepWords[] = [
  { heading: 'El álbum', sentences: ['Abajo estás tú.', 'Toca una cara.'], piece: 'album' },
  { heading: 'La barra', sentences: ['Siempre está abajo.'], piece: 'places' },
  { heading: 'Tú', sentences: ['Aquí cambias quién eres.'], piece: 'nowhere' },
]

@Component({
  selector: 'app-probe',
  imports: [RtTourComponent],
  template: `
    <button type="button" id="opener">Ver</button>
    <main><div data-tour="album">Álbum</div></main>
    <div data-tour="places" class="gone">Rail</div>
    <div data-tour="places">Barra</div>
    <rt-tour
      [shown]="shown()"
      [steps]="steps"
      [at]="at()"
      [labels]="{
        count: 'Paso ' + (at() + 1) + ' de 3',
        skip: 'Saltar',
        skipKey: 'Saltar (Esc)',
        back: 'Atrás',
        backKey: '← Atrás',
        next: 'Siguiente',
        nextKey: 'Siguiente →',
        done: 'Empezar',
      }"
      (atChange)="moved($event)"
      (skip)="ended.push('skip'); shown.set(false)"
      (done)="ended.push('done'); shown.set(false)"
    />
  `,
})
class Probe {
  readonly steps = STEPS
  readonly shown = signal(false)
  readonly at = signal(0)
  readonly ended: string[] = []
  moved(at: number): void {
    this.at.set(at)
  }
}

const rect = (left: number, top: number, width: number, height: number) =>
  new DOMRect(left, top, width, height)

describe('RtTourComponent', () => {
  let places: Map<string, DOMRect>
  const scrolled = vi.fn()

  async function render() {
    const fixture = TestBed.createComponent(Probe)
    const host = fixture.nativeElement as HTMLElement
    document.body.append(host)
    await fixture.whenStable()
    const probe = fixture.componentInstance
    const dialog = host.querySelector('dialog')!
    const button = (part: string) =>
      dialog.querySelector<HTMLButtonElement>(`[data-testid="tour.${part}"]`)!
    const lit = () => dialog.querySelector<HTMLElement>('[data-part="lit"]')
    const open = async () => {
      host.querySelector<HTMLElement>('#opener')!.focus()
      probe.shown.set(true)
      await fixture.whenStable()
    }
    const title = () => dialog.querySelector('h2')!
    const press = async (part: string) => {
      button(part).click()
      await fixture.whenStable()
    }
    return { fixture, host, probe, dialog, button, lit, open, title, press }
  }

  beforeEach(() => {
    installFakeDialog()
    places = new Map([
      ['album', rect(16, 100, 358, 300)],
      ['places', rect(0, 700, 390, 68)],
    ])
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element
    ) {
      if (this.matches('.gone')) return rect(0, 0, 0, 0)
      if (this.matches('[data-part="veil"]')) return rect(0, 0, 390, 768)
      return places.get(this.getAttribute('data-tour') ?? '') ?? rect(0, 0, 0, 0)
    })
    Element.prototype.scrollIntoView = scrolled
    scrolled.mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.body.replaceChildren()
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  })

  it('test_a_step_lights_its_piece_and_says_its_place_its_title_and_its_text', async () => {
    const { dialog, open, lit, title } = await render()
    expect(dialog.open).toBe(false)
    await open()

    expect(dialog.open).toBe(true)
    await vi.waitFor(() => expect(lit()?.style.top).toBe('100px'))
    expect([lit()!.style.left, lit()!.style.width, lit()!.style.height]).toEqual([
      ...['16px', '358px', '300px'],
    ])
    expect(dialog.textContent).toContain('Paso 1 de 3')
    expect(dialog.querySelectorAll('[data-part="dot"]')).toHaveLength(3)
    expect(title().textContent!.trim()).toBe('El álbum')
    expect([...dialog.querySelectorAll('p')].map((p) => p.textContent!.trim())).toEqual(
      expect.arrayContaining(['Abajo estás tú.', 'Toca una cara.'])
    )
  })

  it('test_the_title_of_each_step_takes_the_focus_and_brings_its_count_and_text_along', async () => {
    const { open, title, press, dialog } = await render()
    await open()
    for (const heading of ['El álbum', 'La barra', 'Tú']) {
      expect(document.activeElement).toBe(title())
      expect(title().textContent!.trim()).toBe(heading)
      const said = title()
        .getAttribute('aria-describedby')!
        .split(' ')
        .map((id) => dialog.querySelector(`[id="${id}"]`)!.textContent!.trim())
      expect(said[0]).toMatch(/^Paso \d de 3$/)
      expect(said[1].length).toBeGreaterThan(5)
      if (heading !== 'Tú') await press('next')
    }
  })

  it('test_the_visible_one_of_two_pieces_with_a_name_is_lit', async () => {
    const { open, press, lit } = await render()
    await open()
    await press('next')

    await vi.waitFor(() => expect(lit()?.style.top).toBe('700px'))
  })

  it('test_a_step_without_its_piece_is_told_without_a_hole', async () => {
    const { open, press, lit, title } = await render()
    await open()
    await vi.waitFor(() => expect(lit()).not.toBeNull())
    await press('next')
    await press('next')

    await vi.waitFor(() => expect(lit()).toBeNull())
    expect(title().textContent!.trim()).toBe('Tú')
  })

  it('test_a_piece_that_comes_later_is_lit_when_it_is_there', async () => {
    const album = places.get('album')!
    places.delete('album')
    const { open, lit } = await render()
    await open()
    expect(lit()).toBeNull()

    places.set('album', album)
    await vi.waitFor(() => expect(lit()?.style.top).toBe('100px'))
  })

  it('test_the_hole_follows_a_piece_that_moves_as_when_the_phone_is_turned', async () => {
    const { open, lit } = await render()
    await open()
    await vi.waitFor(() => expect(lit()?.style.top).toBe('100px'))

    places.set('album', rect(40, 60, 500, 200))
    await vi.waitFor(() => expect(lit()?.style.top).toBe('60px'))
  })

  it('test_a_piece_out_of_the_window_is_brought_in_sight_once_and_then_lit', async () => {
    places.set('album', rect(16, 1500, 358, 300))
    scrolled.mockImplementation(() => places.set('album', rect(16, 90, 358, 300)))
    const { open, lit } = await render()
    await open()

    await vi.waitFor(() => expect(lit()?.style.top).toBe('90px'))
    expect(scrolled).toHaveBeenCalledTimes(1)
  })

  it('test_the_buttons_go_back_and_on_and_the_last_one_ends', async () => {
    const { open, press, button, probe } = await render()
    await open()
    expect(button('back')).toBeNull()
    await press('next')
    expect(probe.at()).toBe(1)
    await press('back')
    expect(probe.at()).toBe(0)
    await press('next')
    await press('next')
    expect(button('next').textContent!.trim()).toBe('Empezar')
    await press('next')

    expect(probe.ended).toEqual(['done'])
  })

  it('test_the_arrows_go_back_and_on_and_never_end_it', async () => {
    const { open, dialog, fixture, probe } = await render()
    await open()
    const key = async (name: string) => {
      dialog.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }))
      await fixture.whenStable()
      return probe.at()
    }
    expect(await key('ArrowLeft')).toBe(0)
    expect(await key('ArrowRight')).toBe(1)
    expect(await key('ArrowRight')).toBe(2)
    expect(await key('ArrowRight')).toBe(2)
    expect(await key('ArrowLeft')).toBe(1)
    expect(probe.ended).toEqual([])
  })

  it.each(['button', 'escape'])(
    'test_it_is_left_at_any_step_and_the_focus_goes_back: %s',
    async (how) => {
      const { open, press, dialog, fixture, probe } = await render()
      await open()
      await press('next')
      if (how === 'button') await press('skip')
      else dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
      await fixture.whenStable()

      expect(probe.ended).toEqual(['skip'])
      expect(dialog.open).toBe(false)
      expect(document.activeElement?.id).toBe('opener')
    }
  )

  it('test_a_press_on_the_veil_or_on_the_lit_piece_does_nothing', async () => {
    const { open, lit, dialog, probe } = await render()
    await open()
    await vi.waitFor(() => expect(lit()).not.toBeNull())
    lit()!.click()
    dialog.querySelector<HTMLElement>('[data-part="veil"]')!.click()

    expect(probe.ended).toEqual([])
    expect(dialog.open).toBe(true)
  })

  it('test_it_stops_looking_for_its_piece_when_it_is_over', async () => {
    const { open, press } = await render()
    await open()
    await press('skip')
    const asked = vi.spyOn(document, 'querySelectorAll')
    await new Promise((resolve) => setTimeout(resolve, 60))

    expect(asked).not.toHaveBeenCalled()
  })
})

describe('tourPiece', () => {
  afterEach(() => document.body.replaceChildren())

  it('test_a_piece_that_is_not_displayed_is_no_piece', () => {
    document.body.innerHTML = '<div data-tour="album"></div>'

    expect(tourPiece(document, 'album')).toBeNull()
    expect(tourPiece(document, 'other')).toBeNull()
  })
})
