import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtSearchHeadComponent } from './search-head.component'

@Component({
  imports: [RtSearchHeadComponent],
  template: `
    <rt-search-head heading="Buscar" cancelLabel="Cancelar" (cancelled)="left = left + 1">
      <input />
    </rt-search-head>
    <input id="other" />
  `,
})
class Host {
  left = 0
}

describe('RtSearchHeadComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Host)
    const host = fixture.nativeElement as HTMLElement
    document.body.append(host)
    await fixture.whenStable()
    return { host, page: fixture.componentInstance }
  }

  afterEach(() => document.body.replaceChildren())

  it('test_a_phone_sees_the_field_and_the_way_out_and_a_reader_hears_the_title_first', async () => {
    const { host, page } = await render()

    expect(host.querySelector('h1')!.textContent).toBe('Buscar')
    expect(host.querySelector('h1')!.classList).toContain('max-desktop:sr-only')
    const cancel = host.querySelector('button')!
    expect(cancel.textContent.trim()).toBe('Cancelar')
    expect(cancel.closest('.desktop\\:hidden')).not.toBeNull()
    cancel.click()
    expect(page.left).toBe(1)
  })

  it('test_the_slash_key_goes_to_the_field_of_the_page', async () => {
    const { host } = await render()
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true })
    )

    expect(document.activeElement).toBe(host.querySelector('rt-search-head input'))
  })
})
