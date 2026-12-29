import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtPopoverComponent } from './popover.component'
import { RtPopoverTriggerDirective } from './popover-trigger.directive'

@Component({
  selector: 'app-menu',
  imports: [RtPopoverComponent, RtPopoverTriggerDirective],
  template: `
    <button type="button" id="before">Antes</button>
    <rt-popover label="Más opciones" [size]="size()" [align]="align()" [(open)]="open">
      <button type="button" rtPopoverTrigger id="trigger">Más opciones</button>
      <button type="button" id="inside">Compartir este dibujo</button>
    </rt-popover>
    <button type="button" id="after">Después</button>
  `,
})
class Menu {
  readonly open = signal(false)
  readonly size = signal<'menu' | 'results'>('menu')
  readonly align = signal<'start' | 'end'>('start')
}

@Component({
  imports: [RtPopoverComponent],
  template: `
    <rt-popover label="12 personas" size="results" [wide]="true" [(open)]="open">
      <input rtPopoverAnchor id="field" />
      <a href="#one" id="answer">Krellia</a>
    </rt-popover>
  `,
})
class Search {
  readonly open = signal(false)
}

/** The page as a frame has it: its `main` can take the focus, and a press gives it that. */
@Component({
  imports: [Menu],
  template: `<main id="page" tabindex="-1"><app-menu /></main>`,
})
class Page {}

describe('RtPopoverComponent', () => {
  async function render<T>(component: new () => T) {
    const fixture = TestBed.createComponent(component)
    const host = fixture.nativeElement as HTMLElement
    document.body.append(host)
    await fixture.whenStable()
    const find = (id: string) => host.querySelector<HTMLElement>(`#${id}`)
    return {
      ...{ fixture, host, find },
      panel: () => host.querySelector<HTMLElement>('[role="group"]'),
      settle: () => fixture.whenStable(),
      press: async (id: string) => {
        find(id)!.click()
        await fixture.whenStable()
      },
      key: async (key: string, from: EventTarget = document.activeElement!) => {
        from.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
        await fixture.whenStable()
      },
    }
  }

  afterEach(() => document.body.replaceChildren())

  it('test_a_closed_popover_holds_nothing_and_its_trigger_says_so', async () => {
    const { find, panel } = await render(Menu)

    expect(panel()).toBeNull()
    expect(find('inside')).toBeNull()
    expect(find('trigger')!.getAttribute('aria-expanded')).toBe('false')
    expect(find('trigger')!.hasAttribute('aria-controls')).toBe(false)
  })

  it('test_its_trigger_opens_it_under_itself_and_names_what_it_controls', async () => {
    const { host, find, panel, press } = await render(Menu)

    await press('trigger')

    const trigger = find('trigger')!
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-controls')).toBe(panel()!.id)
    expect(panel()!.getAttribute('aria-label')).toBe('Más opciones')
    // Right after its trigger, so Tab goes from one into the other.
    expect(trigger.nextElementSibling).toBe(panel())
    expect(panel()!.contains(find('inside'))).toBe(true)
    // No veil and no modal: the page beside it stays within reach.
    expect(host.querySelector('dialog')).toBeNull()
    // The focus stays on the trigger, which Safari does not focus by itself.
    expect(document.activeElement).toBe(trigger)
  })

  it('test_its_trigger_closes_it_again', async () => {
    const { fixture, panel, press } = await render(Menu)
    await press('trigger')

    await press('trigger')

    expect(panel()).toBeNull()
    expect(fixture.componentInstance.open()).toBe(false)
  })

  it('test_escape_closes_it_and_the_focus_returns_to_the_trigger', async () => {
    const { find, panel, press, key } = await render(Menu)
    await press('trigger')
    find('inside')!.focus()

    await key('Escape')

    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(find('trigger'))
  })

  it('test_escape_closes_it_wherever_the_focus_is_and_leaves_it_there', async () => {
    const { find, panel, press, key } = await render(Menu)
    await press('trigger')
    find('before')!.focus()
    expect(panel()).not.toBeNull()

    await key('Escape')

    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(find('before'))
  })

  it('test_a_press_outside_closes_it_and_one_inside_does_not', async () => {
    const { find, panel, press, settle } = await render(Menu)
    await press('trigger')

    find('inside')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await settle()
    expect(panel()).not.toBeNull()

    find('after')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await settle()
    expect(panel()).toBeNull()
  })

  it('test_the_focus_that_leaves_it_closes_it', async () => {
    const { find, panel, press, settle } = await render(Menu)
    await press('trigger')
    const leave = (to: HTMLElement | null) =>
      find('inside')!.dispatchEvent(
        new FocusEvent('focusout', { bubbles: true, relatedTarget: to })
      )

    // To its own trigger, or to nowhere (another window): it stays.
    leave(find('trigger'))
    leave(null)
    await settle()
    expect(panel()).not.toBeNull()

    leave(find('after'))
    await settle()
    expect(panel()).toBeNull()
  })

  /**
   * What Safari does with a press on something it gives no focus, a button first of all,
   * and every browser with one on a text: the focus goes to the nearest thing around it
   * that takes it, between `pointerdown` and `click`.
   */
  function pressAsSafari(on: HTMLElement): void {
    on.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    on.parentElement!.closest<HTMLElement>('[tabindex]')!.focus()
  }

  it('test_a_press_inside_that_gives_the_focus_to_what_is_around_it_does_not_close_it', async () => {
    const { find, panel, press, settle } = await render(Page)
    await press('trigger')
    const pressed = vi.fn()
    find('inside')!.addEventListener('click', pressed)

    pressAsSafari(find('inside')!)
    await settle()
    // Closed by now, the button would be gone before its click.
    expect(panel()).not.toBeNull()
    find('inside')!.click()
    await settle()

    expect(pressed).toHaveBeenCalledTimes(1)
    expect(panel()).not.toBeNull()
  })

  it('test_a_press_on_its_trigger_that_takes_no_focus_closes_it_and_does_not_open_it_again', async () => {
    const { find, panel, press, settle } = await render(Page)
    await press('trigger')

    pressAsSafari(find('trigger')!)
    expect(document.activeElement).toBe(find('page'))
    await settle()
    await press('trigger')

    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(find('trigger'))
  })

  it('test_after_a_press_inside_escape_and_the_way_out_work_as_from_the_keyboard', async () => {
    const { find, panel, press, settle, key } = await render(Page)
    await press('trigger')
    pressAsSafari(find('inside')!)

    await key('Escape')
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(find('trigger'))

    await press('trigger')
    pressAsSafari(find('inside')!)
    find('after')!.focus()
    await settle()
    expect(panel()).toBeNull()
  })

  it('test_a_closed_popover_listens_to_nothing', async () => {
    const { fixture, find, key, settle } = await render(Menu)
    const set = vi.spyOn(fixture.componentInstance.open, 'set')

    await key('Escape', document.body)
    find('after')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await settle()

    expect(set).not.toHaveBeenCalled()
  })

  it.each([
    ['menu', 'start', ['desktop:w-100', 'desktop:left-0']],
    ['results', 'end', ['desktop:w-(--column-max)', 'desktop:right-0']],
  ] as const)(
    'test_it_is_as_wide_as_what_it_holds_and_hangs_from_one_side: %s %s',
    async (size, align, classes) => {
      const { fixture, panel, press, settle } = await render(Menu)
      fixture.componentInstance.size.set(size)
      fixture.componentInstance.align.set(align)
      await settle()
      await press('trigger')
      const look = panel()!.className.split(/\s+/)

      expect(look).toEqual(expect.arrayContaining([...classes]))
      // The paper and the edge of what covers the page, under its trigger, and no veil.
      expect(look).toEqual(
        expect.arrayContaining(['bg-surface-0', 'border', 'border-hairline-strong', 'rounded-lg'])
      )
      expect(look).toContain('desktop:absolute')
      expect(look).toContain('duration-(--motion-base)')
    }
  )

  it('test_under_a_field_the_page_opens_it_and_the_focus_stays_in_the_field', async () => {
    const { fixture, host, find, panel, key, settle } = await render(Search)
    const field = find('field')!
    field.focus()
    expect(host.querySelector('rt-popover')!.className).not.toContain('desktop:inline-block')

    fixture.componentInstance.open.set(true)
    await settle()
    expect(panel()!.getAttribute('aria-label')).toBe('12 personas')
    expect(document.activeElement).toBe(field)

    await key('Escape')
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(field)
  })
})
