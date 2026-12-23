import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtButtonComponent } from '../button/button.component'
import { RtRunningHeadComponent } from './running-head.component'

/** Rows of 100 px under a heading of 100 px, seen from `scrolled`. */
let scrolled = 0
const at = (top: number) => ({ box: () => new DOMRect(0, top - scrolled, 300, 100) })

@Component({
  imports: [RtButtonComponent, RtRunningHeadComponent],
  template: `
    <rt-running-head
      [text]="'Fila ' + position()"
      [after]="heading"
      [passes]="rows"
      [(position)]="position"
    >
      <button rt-button type="button">Volver</button>
    </rt-running-head>
  `,
})
class Host {
  readonly heading = at(0)
  readonly rows = Array.from({ length: 9 }, (_, row) => at(100 + row * 100))
  readonly position = signal(0)
}

describe('RtRunningHeadComponent', () => {
  async function render() {
    scrolled = 0
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const scrollTo = async (top: number) => {
      scrolled = top
      window.dispatchEvent(new Event('scroll'))
      await fixture.whenStable()
      return host.querySelector('p')?.textContent?.trim()
    }
    return { fixture, host, scrollTo }
  }

  it('test_the_running_head_comes_when_the_heading_is_gone_and_leaves_with_it', async () => {
    const { host, scrollTo } = await render()
    expect(host.querySelector('p, button')).toBeNull()

    expect(await scrollTo(100)).toBeUndefined()
    expect(await scrollTo(101)).toBe('Fila 1')
    expect(host.querySelector('button')?.textContent).toBe('Volver')
    expect(await scrollTo(0)).toBeUndefined()
    expect(host.querySelector('p, button')).toBeNull()
  })

  it('test_the_running_head_names_the_first_row_it_does_not_cover', async () => {
    const { host, scrollTo } = await render()
    await scrollTo(300)
    vi.spyOn(host.querySelector('rt-running-head > div')!, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 300, 60)
    )

    // From 60 px down: the row that starts at 0 is under it, the next one is not.
    expect(await scrollTo(300)).toBe('Fila 3')
    expect(await scrollTo(340)).toBe('Fila 3')
    expect(await scrollTo(341)).toBe('Fila 4')
    expect(await scrollTo(5000)).toBe('Fila 8')
  })

  it('test_the_running_head_announces_nothing_while_it_changes', async () => {
    const { host, scrollTo } = await render()
    await scrollTo(400)

    expect(host.querySelector('[aria-live], [role]')).toBeNull()
    expect(host.closest('[aria-live]')).toBeNull()
  })

  it('test_the_running_head_stops_listening_when_its_page_is_left', async () => {
    const { fixture } = await render()
    const box = vi.spyOn(fixture.componentInstance.heading, 'box')
    fixture.destroy()
    window.dispatchEvent(new Event('scroll'))

    expect(box).not.toHaveBeenCalled()
  })
})
