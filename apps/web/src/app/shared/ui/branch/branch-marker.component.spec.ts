import { TestBed } from '@angular/core/testing'
import { BRANCH_SLOTS } from './branch'
import { RtBranchMarkerComponent } from './branch-marker.component'

describe('RtBranchMarkerComponent', () => {
  async function marker(slot: number, label?: string) {
    const fixture = TestBed.createComponent(RtBranchMarkerComponent)
    fixture.componentRef.setInput('slot', slot)
    fixture.componentRef.setInput('label', label)
    await fixture.whenStable()
    return (fixture.nativeElement as HTMLElement).querySelector('svg')!
  }

  it('test_every_branch_has_its_own_shape_and_colour', async () => {
    const shapes = new Set<string>()
    const colours = new Set<string>()
    for (const slot of BRANCH_SLOTS) {
      const svg = await marker(slot)
      shapes.add(svg.querySelector('path')!.getAttribute('d')!)
      colours.add(svg.getAttribute('class')!)
    }

    expect(shapes.size).toBe(4)
    expect(colours.size).toBe(4)
  })

  it('test_branch_marker_is_decorative_unless_it_has_a_name', async () => {
    expect((await marker(1)).getAttribute('aria-hidden')).toBe('true')

    const named = await marker(1, 'Aurelio')
    expect(named.getAttribute('role')).toBe('img')
    expect(named.getAttribute('aria-label')).toBe('Aurelio')
    expect(named.hasAttribute('aria-hidden')).toBe(false)
  })
})
