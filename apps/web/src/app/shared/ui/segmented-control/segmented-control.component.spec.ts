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

  it('test_the_chosen_segment_is_a_pill_filled_with_ink_and_heavier', async () => {
    const { fixture, host } = await render()
    fixture.componentRef.setInput('options', [
      { value: 'aurelio', label: 'Claro' },
      { value: 'ofelia', label: 'Oscuro' },
    ])
    await fixture.whenStable()
    const [chosen, other] = [...host.querySelectorAll('button')].map((one) => one.classList)

    for (const cue of ['bg-ink-1', 'text-surface-0', 'font-bold']) {
      expect(chosen, cue).toContain(cue)
      expect(other, cue).not.toContain(cue)
    }
    expect(other).toContain('border-hairline-strong')
    expect(other).toContain('text-ink-1')
  })

  it('test_segments_are_pills_of_48_px_that_share_the_row_6_px_apart_and_wrap_whole', async () => {
    const { host, options } = await render()

    for (const name of ['flex', 'flex-wrap', 'gap-1.5']) {
      expect(host.classList, name).toContain(name)
    }
    for (const option of options) {
      expect(option.classList).toContain('min-h-(--target)')
      expect(option.classList).toContain('rounded-lg')
      expect(option.classList).toContain('flex-1')
      expect(option.classList).toContain('min-w-min')
    }
  })

  it('test_a_segment_of_a_grandparent_is_on_the_tint_where_its_marker_reads', async () => {
    const [chosen, other] = (await render()).options.map((option) => option.classList)

    expect(chosen).toContain('bg-branch-1-soft')
    expect(other).toContain('bg-branch-2-soft')
    // No marker reads on a fill of ink: the chosen one has an edge of ink and the weight.
    for (const cue of ['border-ink-1', 'font-bold']) {
      expect(chosen, cue).toContain(cue)
      expect(other, cue).not.toContain(cue)
    }
    expect(chosen).not.toContain('bg-ink-1')
    expect(chosen).toContain('border-2')
    expect(other).toContain('border-2')
  })

  it('test_a_disabled_segment_is_shown_and_cannot_be_chosen', async () => {
    const { fixture, host } = await render()
    fixture.componentRef.setInput('options', [
      { value: 'aurelio', label: 'Aurelio', branch: 1 },
      { value: 'unknown', label: 'Abuela paterna', detail: 'sin datos', disabled: true },
    ])
    await fixture.whenStable()
    const missing = host.querySelectorAll('button')[1]
    missing.click()

    expect(missing.disabled).toBe(true)
    expect(missing.textContent).toContain('sin datos')
    expect(missing.classList).toContain('disabled:border-dashed')
    expect(missing.classList).toContain('disabled:text-ink-3')
    expect(fixture.componentInstance.value()).toBe('aurelio')
  })

  it('test_segment_shows_its_detail_and_branch_shape', async () => {
    const [selected] = (await render()).options

    expect(selected.textContent).toContain('68 gen.')
    expect(selected.querySelector('rt-branch-marker')).not.toBeNull()
    expect(selected.getAttribute('data-testid')).toBe('probe.aurelio')
  })
})
