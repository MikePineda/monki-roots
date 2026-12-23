import { TestBed } from '@angular/core/testing'
import { RtSegmentedControlComponent } from './segmented-control.component'

describe('RtSegmentedControlComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(RtSegmentedControlComponent)
    fixture.componentRef.setInput('label', 'Abuelos')
    fixture.componentRef.setInput('testId', 'probe')
    fixture.componentRef.setInput('value', 'aurelio')
    fixture.componentRef.setInput('options', [
      { value: 'aurelio', label: 'Aurelio', detail: '68 gen.', branch: 1 },
      { value: 'ofelia', label: 'Ofelia', detail: '31 gen.', branch: 2 },
    ])
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    return { fixture, host, options: [...host.querySelectorAll('button')] }
  }
  const pressed = (options: Element[]) => options.map((o) => o.getAttribute('aria-pressed'))

  it('test_segmented_control_is_a_named_group', async () => {
    const { host } = await render()

    expect(host.getAttribute('role')).toBe('group')
    expect(host.getAttribute('aria-label')).toBe('Abuelos')
  })

  it('test_choosing_a_segment_moves_the_selection_and_the_value', async () => {
    const { fixture, options } = await render()
    expect(pressed(options)).toEqual(['true', 'false'])

    options[1].click()
    await fixture.whenStable()

    expect(pressed(options)).toEqual(['false', 'true'])
    expect(fixture.componentInstance.value()).toBe('ofelia')
  })

  it('test_selected_segment_has_three_cues', async () => {
    const [selected, other] = (await render()).options

    for (const cue of ['bg-accent-soft', 'line-selected', 'font-semibold']) {
      expect(selected.classList.contains(cue), cue).toBe(true)
      expect(other.classList.contains(cue), cue).toBe(false)
    }
  })

  it('test_segment_shows_its_detail_and_branch_shape', async () => {
    const [selected] = (await render()).options

    expect(selected.textContent).toContain('68 gen.')
    expect(selected.querySelector('rt-branch-marker')).not.toBeNull()
    expect(selected.getAttribute('data-testid')).toBe('probe.aurelio')
  })
})
