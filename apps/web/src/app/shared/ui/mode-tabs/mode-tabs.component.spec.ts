import { TestBed } from '@angular/core/testing'
import { RtModeTabsComponent, type ModeTabColumns } from './mode-tabs.component'

describe('RtModeTabsComponent', () => {
  async function render(value = 'fan', columns: ModeTabColumns = 'row') {
    const fixture = TestBed.createComponent(RtModeTabsComponent)
    for (const [name, one] of Object.entries({
      ...{ label: 'Mi gente', testId: 'people.mode', panel: 'people-panel', value, columns },
      tabs: [
        { value: 'fan', label: 'Abanico' },
        { value: 'tree', label: 'Árbol' },
        { value: 'sky', label: 'Cielo', lang: 'es' },
      ],
    })) {
      fixture.componentRef.setInput(name, one)
    }
    const host = fixture.nativeElement as HTMLElement
    document.body.append(host)
    await fixture.whenStable()
    const tabs = [...host.querySelectorAll('button')]
    const press = async (key: string, at = tabs.findIndex((tab) => tab.tabIndex === 0)) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      tabs[at].dispatchEvent(event)
      await fixture.whenStable()
      return event
    }
    return { fixture, host, tabs, press }
  }
  const selected = (tabs: Element[]) => tabs.map((tab) => tab.getAttribute('aria-selected'))

  afterEach(() => document.body.replaceChildren())

  it('test_the_modes_of_a_page_are_a_named_list_of_tabs', async () => {
    const { host, tabs } = await render()

    expect(host.getAttribute('role')).toBe('tablist')
    expect(host.getAttribute('aria-label')).toBe('Mi gente')
    expect(tabs.map((tab) => tab.getAttribute('role'))).toEqual(['tab', 'tab', 'tab'])
    expect(tabs.map((tab) => tab.textContent.trim())).toEqual(['Abanico', 'Árbol', 'Cielo'])
    expect(tabs.map((tab) => tab.getAttribute('aria-controls'))).toEqual([
      ...['people-panel', 'people-panel', 'people-panel'],
    ])
    expect(tabs[2].getAttribute('lang')).toBe('es')
    expect(tabs[1].getAttribute('data-testid')).toBe('people.mode.tree')
  })

  it('test_choosing_a_tab_moves_the_selection_and_the_value', async () => {
    const { fixture, tabs } = await render()
    expect(selected(tabs)).toEqual(['true', 'false', 'false'])

    tabs[2].click()
    await fixture.whenStable()

    expect(selected(tabs)).toEqual(['false', 'false', 'true'])
    expect(fixture.componentInstance.value()).toBe('sky')
  })

  it('test_the_chosen_tab_is_filled_with_ink_and_heavier_and_the_others_are_outlined_in_the_accent', async () => {
    const [chosen, other] = (await render()).tabs.map((tab) => tab.classList)

    for (const cue of ['bg-ink-1', 'text-surface-0', 'font-bold']) {
      expect(chosen, cue).toContain(cue)
      expect(other, cue).not.toContain(cue)
    }
    for (const name of ['bg-surface-1', 'border', 'border-hairline-strong', 'text-accent']) {
      expect(other, name).toContain(name)
    }
  })

  it('test_every_tab_is_a_pill_of_48_px_and_they_stand_8_px_apart', async () => {
    const { host, tabs } = await render()

    for (const tab of tabs) {
      expect(tab.classList).toContain('rounded-full')
      expect(tab.classList).toContain('min-h-(--target)')
    }
    expect(host.classList).toContain('gap-2')
    expect(host.classList).toContain('flex-wrap')
  })

  it.each([
    [2, '*:basis-[calc(50%-5px)]'],
    [3, '*:basis-[calc(33.33%-6px)]'],
  ] as const)(
    'test_long_labels_stand_in_%s_equal_columns_on_a_phone_and_break_instead_of_shrinking',
    async (columns, share) => {
      const { host, tabs } = await render('fan', columns)

      expect(host.classList).toContain(share)
      // A word that does not fit its column takes the next line: it is never split.
      expect(host.classList).toContain('flex-wrap')
      expect(tabs[0].classList).not.toContain('min-w-0')
      // From the desktop on there is room for one row.
      expect(host.classList).toContain('lg:*:basis-auto')
      expect(tabs[0].querySelector('span')!.classList).toContain('wrap-break-word')
      expect(tabs[0].outerHTML).not.toMatch(/truncate|whitespace-nowrap|text-ellipsis/)
    }
  )

  it('test_the_tab_key_stops_once_and_the_arrows_go_on_and_choose', async () => {
    const { fixture, tabs, press } = await render('tree')
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([-1, 0, -1])

    const event = await press('ArrowRight')

    expect(event.defaultPrevented).toBe(true)
    expect(fixture.componentInstance.value()).toBe('sky')
    expect(document.activeElement).toBe(tabs[2])
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([-1, -1, 0])
  })

  it.each([
    ['ArrowRight', 'sky', 'fan'],
    ['ArrowLeft', 'fan', 'sky'],
    ['ArrowLeft', 'sky', 'tree'],
    ['Home', 'sky', 'fan'],
    ['End', 'fan', 'sky'],
  ])('test_%s_from_%s_goes_to_%s', async (key, from, to) => {
    const { fixture, press } = await render(from)

    await press(key)

    expect(fixture.componentInstance.value()).toBe(to)
  })

  it('test_any_other_key_is_left_alone', async () => {
    const { fixture, press } = await render()

    const event = await press('a')

    expect(event.defaultPrevented).toBe(false)
    expect(fixture.componentInstance.value()).toBe('fan')
  })

  it('test_while_no_tab_is_chosen_the_first_one_can_still_be_reached', async () => {
    const { tabs } = await render('nothing')

    expect(selected(tabs)).toEqual(['false', 'false', 'false'])
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1])
  })
})
