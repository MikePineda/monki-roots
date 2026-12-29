import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { spokenText } from '../../../../testing/spoken-text'
import type { Face } from '../face/face'
import { RtPersonHeaderComponent } from './person-header.component'

@Component({
  imports: [RtPersonHeaderComponent],
  template: `
    <rt-person-header
      name="Krellia Vexlantis"
      portraitAlt="Retrato de Krellia"
      relation="Es tu abuela paterna."
      [lines]="['1931–1974', 'Nació en Port Glimmer']"
      [face]="face()"
      [branch]="{ slot: 2, name: 'Tu abuela paterna' }"
      [way]="{ label: 'Llegas así:', steps: ['Tú', 'Quimbo', 'Krellia'] }"
      [legendary]="legendary()"
      (enlarge)="asked = asked + 1"
      ><p>Con documentos</p></rt-person-header
    >
  `,
})
class Host {
  readonly face = signal<Face>({ initials: 'KV', branch: 2 })
  readonly legendary = signal(false)
  asked = 0
}

const portrait = { src: '/kit/portrait.svg', width: 400, height: 500 }

describe('RtPersonHeaderComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const button = () => host.querySelector<HTMLButtonElement>('button')
    return { fixture, host, button, page: fixture.componentInstance }
  }

  it('test_it_says_the_name_the_years_the_relation_and_the_way_before_anything_else', async () => {
    const { host } = await render()

    // What is decoration for a reader stays out of it: the initials and the arrows.
    for (const hidden of host.querySelectorAll('[aria-hidden="true"]')) hidden.remove()
    expect(spokenText(host)).toBe(
      'Krellia Vexlantis 1931–1974 Nació en Port Glimmer Es tu abuela paterna. ' +
        'Llegas así: Tú Quimbo Krellia Con documentos'
    )
    expect(host.querySelector('[role="heading"]')!.getAttribute('aria-level')).toBe('1')
  })

  it('test_somebody_without_a_portrait_has_a_face_and_nothing_to_press', async () => {
    const { host, button } = await render()

    expect(host.querySelector('rt-face')!.textContent.trim()).toBe('KV')
    expect(button()).toBeNull()
  })

  it('test_pressing_a_portrait_asks_for_a_larger_one', async () => {
    const { fixture, host, button, page } = await render()
    page.face.set({ portrait, initials: 'KV' })
    await fixture.whenStable()

    expect(button()!.getAttribute('aria-haspopup')).toBe('dialog')
    expect(host.querySelector('img')!.alt).toBe('Retrato de Krellia')
    button()!.click()
    expect(page.asked).toBe(1)
  })

  it('test_a_portrait_that_is_lost_leaves_the_initials_and_no_button_until_there_is_another', async () => {
    const { fixture, host, button, page } = await render()
    page.face.set({ portrait, initials: 'KV' })
    await fixture.whenStable()
    host.querySelector('img')!.dispatchEvent(new Event('error'))
    await fixture.whenStable()

    expect(button()).toBeNull()
    expect(host.querySelector('rt-face')!.textContent.trim()).toBe('KV')
    // The same address in a new object is not another chance.
    page.face.set({ portrait: { ...portrait }, initials: 'KV' })
    await fixture.whenStable()
    expect(button()).toBeNull()
    page.face.set({ portrait: { ...portrait, src: '/kit/other.svg' }, initials: 'KV' })
    await fixture.whenStable()
    expect(button()).not.toBeNull()
  })

  it('test_past_the_legendary_line_the_name_is_in_italics', async () => {
    const { fixture, host, page } = await render()
    const name = () => host.querySelector('[role="heading"]')!.className

    expect(name()).not.toContain('italic')
    page.legendary.set(true)
    await fixture.whenStable()
    expect(name()).toContain('italic')
  })
})
