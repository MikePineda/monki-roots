import { TestBed } from '@angular/core/testing'
import { RtPlacePeekComponent } from './place-peek.component'

describe('RtPlacePeek', () => {
  async function render(people: { id: string; name: string; face: { initials: string } }[]) {
    const fixture = TestBed.createComponent(RtPlacePeekComponent)
    const inputs = {
      ...{ label: 'Chosen country', name: 'Glimland', detail: '12 ancestors · 1700 – 1890' },
      ...{ people, peopleLabel: 'Born there', closeLabel: 'Close' },
    }
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value)
    await fixture.whenStable()
    return { fixture, host: fixture.nativeElement as HTMLElement }
  }

  it('test_a_country_says_its_name_how_many_and_who_with_a_name_under_each_face', async () => {
    const { host } = await render([
      { id: 'a', name: 'Zelpha', face: { initials: 'ZG' } },
      { id: 'b', name: 'Krellan', face: { initials: 'KV' } },
    ])

    expect(host.getAttribute('aria-label')).toBe('Chosen country')
    expect(host.querySelector('[role="heading"]')!.textContent).toBe('Glimland')
    expect(host.textContent).toContain('12 ancestors · 1700 – 1890')
    const faces = [...host.querySelectorAll('[aria-label="Born there"] li')]
    expect(faces.map((one) => one.lastElementChild!.textContent)).toEqual(['Zelpha', 'Krellan'])
    expect(faces.every((one) => one.querySelector('rt-face') !== null)).toBe(true)
  })

  it('test_without_anybody_to_show_there_is_no_empty_list_and_it_still_closes', async () => {
    const { fixture, host } = await render([])
    const closed = vi.fn()
    fixture.componentInstance.dismiss.subscribe(closed)

    expect(host.querySelector('ul')).toBeNull()
    host.querySelector<HTMLElement>('[data-testid="peek.close"]')!.click()
    expect(closed).toHaveBeenCalledOnce()
  })
})
