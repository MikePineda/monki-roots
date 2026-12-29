import { TestBed } from '@angular/core/testing'
import { RtLoadingStateComponent } from './loading-state.component'

describe('RtLoadingStateComponent', () => {
  async function render(progress?: number) {
    const fixture = TestBed.createComponent(RtLoadingStateComponent)
    fixture.componentRef.setInput('label', 'Abriendo el árbol…')
    fixture.componentRef.setInput('progress', progress)
    await fixture.whenStable()
    return fixture.nativeElement as HTMLElement
  }

  it('test_loading_state_announces_its_sentence', async () => {
    const host = await render()

    expect(host.querySelector('[role="status"]')?.textContent?.trim()).toBe('Abriendo el árbol…')
  })

  it('test_loading_state_shows_real_progress_only', async () => {
    expect((await render()).querySelector('[role="progressbar"]')).toBeNull()

    const bar = (await render(0.62)).querySelector<HTMLElement>('[role="progressbar"]')!
    expect(bar.getAttribute('aria-valuenow')).toBe('62')
    expect(bar.getAttribute('aria-label')).toBe('Abriendo el árbol…')
    expect((bar.firstElementChild as HTMLElement).style.width).toBe('62%')
  })

  it.each([
    [-1, '0'],
    [7, '100'],
  ])('test_loading_state_keeps_progress_%s_in_range', async (progress, shown) => {
    const bar = (await render(progress)).querySelector('[role="progressbar"]')

    expect(bar?.getAttribute('aria-valuenow')).toBe(shown)
  })

  it('test_loading_state_blocks_stay_still_and_silent', async () => {
    const host = await render(0.5)

    expect(host.querySelector('[aria-hidden="true"]')?.children.length).toBeGreaterThan(2)
    expect(host.innerHTML).not.toMatch(/animate-|transition/)
  })

  it('test_loading_state_blocks_are_sunken_and_have_the_corners_of_what_they_stand_for', async () => {
    const host = await render(0.5)
    const blocks = [...host.querySelectorAll('[aria-hidden="true"] .bg-surface-2')]
    const faces = blocks.filter((block) => block.classList.contains('size-11'))

    expect(faces).toHaveLength(3)
    expect(blocks.length).toBe(9)
    for (const face of faces) expect(face.classList).toContain('rounded-full')
    for (const block of blocks) expect(block.className).toMatch(/\brounded-(?:full|sm)\b/)
    const bar = host.querySelector('[role="progressbar"]')!
    expect(bar.classList).toContain('rounded-full')
    expect(bar.classList).toContain('bg-surface-2')
  })
})
