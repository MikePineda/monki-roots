import { TestBed } from '@angular/core/testing'
import { RIVER_HEIGHT, RIVER_WIDTH, riverCourse } from './river-course'
import { type RiverBranch, RtRiverComponent } from './river.component'

const BRANCHES: RiverBranch[] = [
  { slot: 1, name: 'Aurelio', reach: 1 },
  { slot: 3, name: 'Fermín', reach: 0.3 },
]

async function render(inputs: Record<string, unknown> = {}) {
  const fixture = TestBed.createComponent(RtRiverComponent)
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value)
  await fixture.whenStable()
  return fixture.nativeElement as HTMLElement
}

describe('RtRiverComponent', () => {
  it('test_a_river_without_names_is_decoration_in_ink', async () => {
    const host = await render()

    expect(host.getAttribute('aria-hidden')).toBe('true')
    expect(host.textContent?.trim()).toBe('')
    expect(host.innerHTML).not.toContain('stroke-branch')
  })

  it('test_each_known_grandparent_has_a_name_a_marker_and_a_colour', async () => {
    const host = await render({ branches: BRANCHES, label: 'Tu árbol como un río' })
    const names = [...host.querySelectorAll('li')].map((item) => item.textContent?.trim())

    expect(host.getAttribute('aria-label')).toBe('Tu árbol como un río')
    expect(names).toEqual(['Aurelio', 'Fermín'])
    expect(host.querySelectorAll('li rt-branch-marker')).toHaveLength(2)
    expect(host.innerHTML).toContain('stroke-branch-3')
    expect(host.innerHTML).not.toContain('stroke-branch-2')
  })

  it('test_a_longer_line_forks_higher_and_the_drawing_never_changes', () => {
    const levels = (reach: number) => riverCourse([{ slot: 1, reach }]).length

    expect(levels(1)).toBeGreaterThan(levels(0.1))
    expect(riverCourse(BRANCHES)).toEqual(riverCourse(BRANCHES))
    expect(riverCourse([])).toEqual([])
  })

  it('test_the_river_stays_inside_its_frame', () => {
    const all = ([1, 2, 3, 4] as const).map((slot) => ({ slot, reach: 1 }))
    const numbers = riverCourse(all).flatMap(({ path }) =>
      [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)])
    )

    expect(numbers.length).toBeGreaterThan(400)
    expect(
      numbers.filter(([x, y]) => x < 0 || x > RIVER_WIDTH || y < 0 || y > RIVER_HEIGHT)
    ).toEqual([])
  })
})
