import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtPageComponent } from './page.component'

@Component({
  imports: [RtPageComponent],
  template: `
    <rt-page [heading]="heading()" [dimmed]="dimmed()">
      <p id="content">Contenido</p>
      <p rtPageFoot id="foot">Pie</p>
    </rt-page>
  `,
})
class Host {
  readonly heading = signal<string | undefined>(undefined)
  readonly dimmed = signal(false)
}

describe('RtPageComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    return { fixture, host: fixture.nativeElement as HTMLElement }
  }

  it('test_a_page_without_a_heading_leaves_it_to_its_content', async () => {
    const { fixture, host } = await render()
    expect(host.querySelector('header, h1')).toBeNull()

    fixture.componentInstance.heading.set('monki-roots')
    await fixture.whenStable()
    expect(host.querySelector('h1')?.textContent).toBe('monki-roots')
  })

  it('test_the_foot_is_outside_the_main_content', async () => {
    const { host } = await render()

    expect(host.querySelector('main #content')).not.toBeNull()
    expect(host.querySelector('#foot')?.closest('main')).toBeNull()
  })

  it('test_a_dimmed_page_steps_back', async () => {
    const { fixture, host } = await render()
    expect(host.querySelector('#content')?.closest('.opacity-40')).toBeNull()

    fixture.componentInstance.dimmed.set(true)
    await fixture.whenStable()
    expect(host.querySelector('#content')?.closest('.opacity-40')).not.toBeNull()
  })
})
