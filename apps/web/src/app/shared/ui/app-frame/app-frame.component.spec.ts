import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtAppFrameComponent } from './app-frame.component'

/** The parts are given in another order than the eye meets them. */
@Component({
  imports: [RtAppFrameComponent],
  template: `
    <rt-app-frame [skipLabel]="skip()">
      <nav rtFrameNav aria-label="Abajo"><a id="in-nav" href="/">Inicio</a></nav>
      <h1>Mi gente</h1>
      <a id="in-content" href="/">Krellia</a>
      <div rtFrameTopLine><a id="in-top-line" href="/">Buscar</a></div>
      <nav rtFrameRail aria-label="Al lado"><a id="in-rail" href="/">Inicio</a></nav>
    </rt-app-frame>
  `,
})
class Host {
  readonly skip = signal<string | undefined>('Saltar al contenido')
}

describe('RtAppFrameComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const region = (name: string) => host.querySelector<HTMLElement>(`[data-region="${name}"]`)!
    return { fixture, host, region }
  }

  it('test_the_regions_are_read_in_the_order_of_the_eye_whatever_order_they_are_given_in', async () => {
    const { host } = await render()

    // A desktop reads rail, top line, page; a phone top line, page, navigation.
    expect(
      [...host.querySelectorAll('[data-region]')].map((region) =>
        region.getAttribute('data-region')
      )
    ).toEqual(['rail', 'top-line', 'content', 'nav'])
  })

  it('test_the_tab_key_goes_from_the_way_to_skip_through_the_regions_in_that_same_order', async () => {
    const { host } = await render()

    expect(
      [...host.querySelectorAll('a, button')].map((stop) => stop.id || stop.textContent.trim())
    ).toEqual(['Saltar al contenido', 'in-rail', 'in-top-line', 'in-content', 'in-nav'])
  })

  it('test_the_top_line_is_the_banner_and_the_page_is_the_one_main_landmark', async () => {
    const { host, region } = await render()

    expect(host.querySelectorAll('header')).toHaveLength(1)
    expect(host.querySelectorAll('main')).toHaveLength(1)
    expect(region('top-line').closest('header')).not.toBeNull()
    expect(host.querySelector('#in-top-line')?.closest('header')).not.toBeNull()
    expect(region('content').closest('main')).not.toBeNull()
    expect(host.querySelector('main h1')?.textContent).toBe('Mi gente')
    expect(host.querySelector('header')?.closest('main')).toBeNull()
  })

  it('test_the_navigation_brings_its_own_landmark_and_stands_outside_banner_and_page', async () => {
    const { host, region } = await render()

    for (const name of ['rail', 'nav']) {
      expect(region(name).closest('header, main'), name).toBeNull()
      expect(region(name).tagName, name).toBe('DIV')
      expect(region(name).hasAttribute('role'), name).toBe(false)
      expect(region(name).querySelectorAll('nav'), name).toHaveLength(1)
    }
    expect(host.querySelectorAll('nav')).toHaveLength(2)
  })

  it('test_the_rail_is_for_a_desktop_and_the_bottom_navigation_for_a_phone', async () => {
    const { region } = await render()

    // Hidden with `display`, so nobody reads or reaches the one that is not there.
    expect([...region('rail').classList]).toContain('max-desktop:hidden')
    expect([...region('nav').classList]).toContain('desktop:hidden')
    for (const name of ['top-line', 'content']) {
      expect(region(name).closest('[class*="hidden"]'), name).toBeNull()
    }
  })

  it('test_the_first_stop_of_the_keyboard_skips_to_the_page', async () => {
    const { host } = await render()
    const skip = host.querySelector('button')!
    expect(skip.type).toBe('button')
    expect(skip.textContent.trim()).toBe('Saltar al contenido')

    skip.click()

    expect(document.activeElement).toBe(host.querySelector('main'))
    // The page takes the focus from the script only: it is no stop of its own.
    expect(host.querySelector('main')?.getAttribute('tabindex')).toBe('-1')
  })

  it('test_without_words_for_it_there_is_no_button_to_skip', async () => {
    const { fixture, host } = await render()

    fixture.componentInstance.skip.set(undefined)
    await fixture.whenStable()

    expect(host.querySelector('button')).toBeNull()
  })

  it('test_a_frame_without_navigation_or_top_line_still_has_its_page', async () => {
    @Component({
      imports: [RtAppFrameComponent],
      template: `<rt-app-frame><p id="alone">Contenido</p></rt-app-frame>`,
    })
    class Bare {}
    const fixture = TestBed.createComponent(Bare)
    await fixture.whenStable()

    expect((fixture.nativeElement as HTMLElement).querySelector('main #alone')).not.toBeNull()
  })
})
