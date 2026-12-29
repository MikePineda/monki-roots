import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtDoorComponent } from './door.component'
import { RtDoorsComponent } from './doors.component'

@Component({
  imports: [RtDoorComponent, RtDoorsComponent],
  template: `
    <ul rt-doors>
      <li>
        <a
          rt-door
          href="#p"
          icon="users"
          name="Mi gente"
          question="Quiénes son"
          value="384 personas"
        ></a>
      </li>
      <li><a rt-door href="#l" icon="map" name="Lugares" question="De dónde venimos"></a></li>
    </ul>
  `,
})
class Probe {}

describe('RtDoorComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    return { host, doors: [...host.querySelectorAll<HTMLElement>('a')] }
  }
  const part = (door: HTMLElement, name: string) => door.querySelector(`[data-part="${name}"]`)

  it('test_a_door_says_where_it_leads_what_it_answers_and_how_much_there_is', async () => {
    const { doors } = await render()

    expect(part(doors[0], 'name')?.textContent).toBe('Mi gente')
    expect(part(doors[0], 'name')?.classList).toContain('type-name')
    expect(part(doors[0], 'question')?.textContent).toBe('Quiénes son')
    expect(part(doors[0], 'value')?.textContent).toBe('384 personas')
    const icons = [...doors[0].querySelectorAll('use')].map(
      (one) => one.getAttribute('href')?.split('#')[1]
    )
    expect(icons).toEqual(['users', 'chevron-right'])
  })

  it('test_a_door_without_a_number_has_no_empty_place_for_it', async () => {
    expect(part((await render()).doors[1], 'value')).toBeNull()
  })

  it('test_the_doors_are_a_list_and_each_is_a_card_that_is_pressed_whole', async () => {
    const { host, doors } = await render()

    expect(host.querySelector('ul')?.getAttribute('role')).toBe('list')
    for (const door of doors) {
      expect(door.classList).toContain('bg-surface-1')
      expect(door.classList).toContain('w-full')
    }
  })

  it('test_nothing_of_a_door_is_cut', async () => {
    for (const span of (await render()).host.querySelectorAll('[data-part]')) {
      expect(span.className).not.toMatch(/truncate|whitespace-nowrap/)
    }
  })
})
