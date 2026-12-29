import { TestBed } from '@angular/core/testing'
import { RtIconCircleComponent } from './icon-circle.component'

describe('RtIconCircleComponent', () => {
  it('test_an_icon_circle_is_a_decorative_icon_in_ink_on_a_round_warm_wash', async () => {
    const fixture = TestBed.createComponent(RtIconCircleComponent)
    fixture.componentRef.setInput('name', 'map')
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement

    for (const name of ['size-11', 'rounded-full', 'bg-warm-soft', 'text-ink-1', 'shrink-0']) {
      expect(host.classList, name).toContain(name)
    }
    expect(host.querySelector('use')?.getAttribute('href')).toMatch(/#map$/)
    expect(host.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })
})
