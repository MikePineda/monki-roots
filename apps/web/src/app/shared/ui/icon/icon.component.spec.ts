import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { TestBed } from '@angular/core/testing'
import { ICON_NAMES } from './icon-names'
import { RtIconComponent } from './icon.component'

describe('RtIconComponent', () => {
  async function render(label?: string) {
    const fixture = TestBed.createComponent(RtIconComponent)
    fixture.componentRef.setInput('name', 'sun')
    fixture.componentRef.setInput('label', label)
    await fixture.whenStable()
    return (fixture.nativeElement as HTMLElement).querySelector('svg')!
  }

  it('test_icon_is_decorative_without_a_label', async () => {
    const svg = await render()

    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.querySelector('use')?.getAttribute('href')).toBe('sprite/icons.svg#sun')
  })

  it('test_icon_with_a_label_is_announced_as_an_image', async () => {
    const svg = await render('Claro')

    expect(svg.getAttribute('role')).toBe('img')
    expect(svg.getAttribute('aria-label')).toBe('Claro')
    expect(svg.hasAttribute('aria-hidden')).toBe(false)
  })

  it('test_sprite_holds_exactly_the_listed_icons', () => {
    const sprite = readFileSync(join(process.cwd(), 'public/sprite/icons.svg'), 'utf8')
    const symbols = [...sprite.matchAll(/<symbol id="([^"]+)"/g)].map((match) => match[1])

    expect(symbols).toEqual([...ICON_NAMES])
  })
})
