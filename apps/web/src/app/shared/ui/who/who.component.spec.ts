import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import type { Face } from '../face/face'
import { RtWhoComponent } from './who.component'

@Component({
  imports: [RtWhoComponent],
  template: `
    <rt-who
      label="Tú eres"
      icon="user"
      [face]="face()"
      [name]="name()"
      [detail]="detail()"
      [action]="action()"
      (act)="acted.set(acted() + 1)"
    />
  `,
})
class Host {
  readonly face = signal<Face | null>({ initials: 'QT' })
  readonly name = signal('Quorina Tarnáblix')
  readonly detail = signal<string | undefined>('El árbol se dibuja desde ti.')
  readonly action = signal<string | undefined>('Cambiar')
  readonly acted = signal(0)
}

describe('RtWhoComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Host)
    document.body.append(fixture.nativeElement as HTMLElement)
    await fixture.whenStable()
    return { fixture, host: fixture.nativeElement as HTMLElement, page: fixture.componentInstance }
  }

  afterEach(() => document.body.replaceChildren())

  it('test_who_looks_is_said_with_a_caption_the_name_and_one_line', async () => {
    const { host } = await render()

    expect(host.querySelector('p')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Tú eres Quorina Tarnáblix El árbol se dibuja desde ti.'
    )
    expect(host.querySelector('[data-testid="who.name"]')?.classList).toContain('type-name')
    expect(host.querySelector('rt-face')).not.toBeNull()
  })

  it('test_somebody_without_a_face_has_an_icon_in_a_circle_and_never_an_empty_one', async () => {
    const { fixture, host, page } = await render()
    page.face.set(null)
    await fixture.whenStable()

    expect(host.querySelector('rt-face')).toBeNull()
    expect(host.querySelector('rt-icon-circle use')?.getAttribute('href')).toContain('#user')
  })

  it('test_the_way_to_change_is_a_button_that_keeps_the_focus_and_says_what_it_opens', async () => {
    const { host, page } = await render()
    const button = host.querySelector<HTMLElement>('[data-testid="who.change"]')!

    button.click()

    expect(button.textContent?.trim()).toBe('Cambiar')
    expect(button.getAttribute('aria-haspopup')).toBe('dialog')
    expect(page.acted()).toBe(1)
    expect(document.activeElement).toBe(button)
  })

  it('test_without_an_action_there_is_no_button', async () => {
    const { fixture, host, page } = await render()
    page.action.set(undefined)
    await fixture.whenStable()

    expect(host.querySelector('button')).toBeNull()
  })
})
