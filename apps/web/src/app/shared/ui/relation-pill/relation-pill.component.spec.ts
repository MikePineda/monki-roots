import { TestBed } from '@angular/core/testing'
import type { BranchRef } from '../branch/branch'
import { RtRelationPillComponent } from './relation-pill.component'

describe('RtRelationPillComponent', () => {
  async function render(branch?: BranchRef) {
    const fixture = TestBed.createComponent(RtRelationPillComponent)
    fixture.componentRef.setInput('text', 'Es tu abuela paterna')
    fixture.componentRef.setInput('branch', branch)
    await fixture.whenStable()
    return fixture.nativeElement as HTMLElement
  }

  it('test_a_relation_is_a_sentence_in_a_pill_at_18_px_and_600', async () => {
    const pill = await render()

    expect(pill.textContent.trim()).toBe('Es tu abuela paterna')
    for (const name of ['rounded-full', 'type-relation', 'text-ink-1']) {
      expect(pill.classList, name).toContain(name)
    }
  })

  it.each([1, 2, 3, 4] as const)(
    'test_with_a_branch_it_is_on_its_tint_with_its_marker_and_its_name: %s',
    async (slot) => {
      const pill = await render({ slot, name: 'Krellia' })
      const marker = pill.querySelector('rt-branch-marker svg')!

      expect(pill.classList).toContain(`bg-branch-${slot}-soft`)
      expect(pill.firstElementChild!.localName).toBe('rt-branch-marker')
      expect(marker.getAttribute('aria-label')).toBe('Krellia')
    }
  )

  it('test_without_a_branch_it_is_on_the_warm_wash_without_a_marker', async () => {
    const pill = await render()

    expect(pill.classList).toContain('bg-warm-soft')
    expect(pill.querySelector('rt-branch-marker')).toBeNull()
  })

  it('test_a_long_relation_wraps_inside_the_page_and_is_no_control', async () => {
    const pill = await render()

    expect(pill.classList).toContain('max-w-full')
    expect(pill.querySelector('span')!.classList).toContain('wrap-anywhere')
    expect(pill.querySelector('button, a')).toBeNull()
    expect(pill.outerHTML).not.toContain('accent')
  })
})
