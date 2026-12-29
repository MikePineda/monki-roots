import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import type { PanelPerson } from './panel-person'
import { RtPersonPanelComponent, type PanelView } from './person-panel.component'

const ZELPHA: PanelPerson = {
  name: 'Zelpha Glimworth',
  face: { initials: 'ZG' },
  lines: ['1874–1951', 'Port Glimmer'],
  relation: 'She is your grandmother.',
  way: { label: 'This way:', steps: ['You', 'Krellan', 'Zelpha'] },
  groups: [
    {
      ...{ id: 'parents', label: 'Their parents' },
      people: [
        { id: 'a', name: 'Aldara Vexlantis', face: { initials: 'AV' } },
        { id: 'b', name: 'Somebody', face: { missing: true }, isFixed: true },
      ],
    },
  ],
}

@Component({
  imports: [RtPersonPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-person-panel
      label="Beside the drawing"
      [personLabel]="person() ? 'Zelpha' : 'Person'"
      listLabel="Everybody"
      [person]="person()"
      nobodyHeading="Nobody yet"
      nobodyText="Tap a face"
      seeListLabel="See everybody"
      [(view)]="view"
      (choose)="chosen.push($event)"
    >
      <a rtPanelActions href="/zelpha">See her page</a>
      <p rtPanelList>The list</p>
    </rt-person-panel>
  `,
})
class Side {
  readonly person = signal<PanelPerson | null>(ZELPHA)
  readonly view = signal<PanelView>('person')
  readonly chosen: string[] = []
}

describe('RtPersonPanel', () => {
  async function render(person: PanelPerson | null) {
    const fixture = TestBed.createComponent(Side)
    fixture.componentInstance.person.set(person)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const tabs = () => [...host.querySelectorAll<HTMLElement>('[role="tab"]')]
    return {
      fixture,
      host,
      tabs,
      find: (id: string) => host.querySelector(`[data-testid="${id}"]`),
    }
  }

  it('test_somebody_else_is_read_from_their_name_and_the_same_person_from_where_one_was', async () => {
    const { fixture, find } = await render(ZELPHA)
    const about = find('panel.person') as HTMLElement
    about.scrollTop = 120

    // The same person again, as when their portrait arrives.
    fixture.componentInstance.person.set({ ...ZELPHA })
    await fixture.whenStable()
    expect(about.scrollTop).toBe(120)

    fixture.componentInstance.person.set({ ...ZELPHA, name: 'Krellan Vexlantis' })
    await fixture.whenStable()
    expect((find('panel.person') as HTMLElement).scrollTop).toBe(0)
  })

  it('test_it_says_who_was_chosen_how_one_gets_there_and_their_family', async () => {
    const { host, tabs, find } = await render(ZELPHA)

    expect(tabs().map((one) => one.textContent.trim())).toEqual(['Zelpha', 'Everybody'])
    expect(host.textContent).toContain('Port Glimmer')
    expect(find('panel.way')!.textContent.replace(/\s+/g, ' ').trim()).toBe(
      'This way: You › Krellan › Zelpha'
    )
    const list = find('panel.parents')!
    expect(host.querySelector(`#${list.getAttribute('aria-labelledby')}`)!.textContent).toBe(
      'Their parents'
    )
    expect(host.textContent).toContain('See her page')
    expect(host.textContent).not.toContain('The list')
  })

  it('test_a_relative_can_be_chosen_unless_there_is_nobody_to_go_to', async () => {
    const { fixture, find } = await render(ZELPHA)
    const rows = [...find('panel.parents')!.querySelectorAll('[rt-person-row]')]

    expect(rows.map(({ tagName }) => tagName)).toEqual(['BUTTON', 'DIV'])
    ;(rows[0] as HTMLElement).click()
    expect(fixture.componentInstance.chosen).toEqual(['a'])
  })

  it('test_with_nobody_chosen_it_says_so_and_offers_the_list', async () => {
    const { fixture, host, find } = await render(null)
    expect(find('panel.nobody')!.textContent).toContain('Nobody yet')
    expect(host.textContent).not.toContain('See her page')

    find('panel.seeList')!.dispatchEvent(new Event('click'))
    await fixture.whenStable()
    expect(fixture.componentInstance.view()).toBe('list')
    expect(host.textContent).toContain('The list')
    expect(find('panel.nobody')).toBeNull()
  })

  it('test_on_a_phone_only_the_list_is_there', async () => {
    const { host, find } = await render(ZELPHA)

    for (const one of [host.querySelector('rt-mode-tabs')!, find('panel.person')!]) {
      expect(one.classList).toContain('max-desktop:hidden')
    }
  })
})
