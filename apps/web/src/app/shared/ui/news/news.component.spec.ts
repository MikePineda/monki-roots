import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtButtonComponent } from '../button/button.component'
import { RtNewsComponent } from './news.component'

@Component({
  imports: [RtButtonComponent, RtNewsComponent],
  template: `
    <rt-news icon="refresh-cw" text="Hay una versión nueva de la app.">
      <button rt-button type="button" variant="primary">Actualizar</button>
      <button rt-button type="button" variant="text">Ahora no</button>
    </rt-news>
  `,
})
class Host {}

describe('RtNewsComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Host)
    document.body.append(fixture.nativeElement)
    await fixture.whenStable()
    return (fixture.nativeElement as HTMLElement).querySelector('rt-news')!
  }

  afterEach(() => document.body.replaceChildren())

  it('test_it_says_one_thing_and_then_what_can_be_done', async () => {
    const news = await render()

    expect(news.querySelector('p')!.textContent.trim()).toBe('Hay una versión nueva de la app.')
    expect([...news.querySelectorAll('button')].map((one) => one.textContent.trim())).toEqual([
      'Actualizar',
      'Ahora no',
    ])
    expect(news.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('test_it_is_no_dialog_and_takes_no_focus', async () => {
    const before = document.activeElement
    const news = await render()

    expect(news.querySelector('dialog, [role="dialog"], [autofocus], [tabindex]')).toBeNull()
    expect(document.activeElement).toBe(before)
  })

  it('test_it_fades_in_with_the_token_that_less_motion_takes_away', async () => {
    const news = await render()

    expect([...news.classList]).toEqual(
      expect.arrayContaining(['duration-(--motion-base)', 'starting:opacity-0'])
    )
  })
})
