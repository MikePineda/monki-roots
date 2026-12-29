import { Location } from '@angular/common'
import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router } from '@angular/router'
import { installFakeFullscreen } from '../../../../testing/fake-fullscreen'
import { WHOLE_STAGE_CONTROLS } from './stage-control'
import { RtStageFrameComponent } from './stage-frame.component'
import { RtStageToggleComponent } from './stage-toggle.component'
import { STAGE_ENTRY } from './stage-entry'

@Component({
  imports: [RtStageFrameComponent, RtStageToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isShown()) {
      <rt-stage-frame enterLabel="Whole screen" leaveLabel="Back to the page">
        <input />
        <rt-stage-toggle />
      </rt-stage-frame>
    }
  `,
})
class Page {
  readonly isShown = signal(true)
  readonly frame = viewChild(RtStageFrameComponent)
}

@Component({ imports: [RtStageToggleComponent], template: `<rt-stage-toggle />` })
class Alone {}

describe('RtStageFrame', () => {
  let screen: ReturnType<typeof installFakeFullscreen> | undefined
  /** Before the frame listens, which lets nobody after it hear of its own steps back. */
  let heard: () => void = () => undefined
  const hear = () => heard()
  let fixture: ReturnType<typeof TestBed.createComponent<Page>> | undefined

  /** On an entry of its own, like a page that somebody went to. */
  async function render({ state = {} as object, address = '/tree?gen=5' } = {}) {
    history.pushState({ navigationId: 7, ...state }, '', address)
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', children: [] }])],
    })
    window.addEventListener('popstate', hear, { capture: true })
    fixture = TestBed.createComponent(Page)
    document.body.append(fixture.nativeElement)
    const settle = () => fixture!.whenStable()
    await settle()
    const host = fixture.nativeElement as HTMLElement
    const button = (id: string) => host.querySelector<HTMLElement>(`[data-testid="stage.${id}"]`)
    const isWhole = () => fixture!.componentInstance.frame()?.isWhole() ?? false
    return {
      ...{ fixture, host, settle, button, isWhole },
      press: async (id: string) => {
        button(id)!.click()
        await settle()
      },
      escape: async () => {
        const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
        document.activeElement!.dispatchEvent(event)
        await settle()
      },
      /** What the browser says once it has gone back. */
      popped: (act: () => void) =>
        new Promise<void>((resolve) => {
          heard = () => setTimeout(resolve)
          act()
        }).then(settle),
    }
  }

  const isMarked = () => STAGE_ENTRY in (history.state ?? {})

  beforeEach(() => TestBed.resetTestingModule())

  afterEach(async () => {
    fixture?.destroy()
    fixture = undefined
    screen?.remove()
    screen = undefined
    window.removeEventListener('popstate', hear, { capture: true })
    document.body.replaceChildren()
    // A step back that was still on its way.
    await new Promise((resolve) => setTimeout(resolve))
    history.replaceState(null, '', '/')
  })

  it('test_the_mode_is_marked_and_the_focus_goes_from_one_button_to_the_other', async () => {
    const { host, press, button, isWhole, popped } = await render()
    const frame = host.querySelector('rt-stage-frame')!
    expect(frame.hasAttribute('data-whole')).toBe(false)
    expect(button('enter')!.querySelector('svg')!.getAttribute('aria-label')).toBe('Whole screen')
    expect(document.activeElement).toBe(document.body)

    await press('enter')
    expect([isWhole(), frame.hasAttribute('data-whole')]).toEqual([true, true])
    expect(button('enter')).toBeNull()
    expect(button('leave')!.querySelector('svg')!.getAttribute('aria-label')).toBe(
      'Back to the page'
    )
    expect(document.activeElement).toBe(button('leave'))

    await popped(() => button('leave')!.click())
    expect([isWhole(), frame.hasAttribute('data-whole')]).toEqual([false, false])
    expect(document.activeElement).toBe(button('enter'))
  })

  it('test_the_buttons_of_a_stage_are_circles_and_the_one_that_leaves_is_alone_at_the_top_right', async () => {
    const { press, button } = await render()
    const round = ['rounded-full', 'size-(--target)', 'border-hairline-strong', 'bg-surface-0']
    expect(button('enter')!.className.split(/\s+/)).toEqual(expect.arrayContaining(round))

    await press('enter')

    const leave = button('leave')!.className.split(/\s+/)
    expect(leave).toEqual(expect.arrayContaining([...round, 'fixed']))
    // Inside the safe area of a phone held either way.
    expect(leave).toContain('top-[max(--spacing(2),env(safe-area-inset-top))]')
    expect(leave).toContain('right-[max(--spacing(2),env(safe-area-inset-right))]')
    // The row of the other controls starts at the other side.
    expect(WHOLE_STAGE_CONTROLS.split(/\s+/)).toEqual(
      expect.arrayContaining(['flex', 'left-[max(--spacing(2),env(safe-area-inset-left))]'])
    )
    // It appears and goes without motion: only the colours of a button under the hand change.
    expect(leave.filter((one) => one.startsWith('transition') || one.includes('animate'))).toEqual([
      'transition-colors',
    ])
  })

  it('test_a_drawing_without_a_frame_has_no_button', async () => {
    const alone = TestBed.createComponent(Alone)
    await alone.whenStable()
    expect(alone.nativeElement.querySelector('button')).toBeNull()
  })

  it('test_escape_leaves_unless_a_sheet_is_open_over_the_drawing', async () => {
    const { press, escape, isWhole } = await render()
    await press('enter')
    const sheet = document.createElement('dialog')
    sheet.open = true
    document.body.append(sheet)
    await escape()
    expect(isWhole()).toBe(true)

    sheet.remove()
    await escape()
    expect(isWhole()).toBe(false)
  })

  it('test_back_leaves_the_mode_and_not_the_page', async () => {
    const { press, isWhole, popped, button } = await render()
    const router = vi.fn()
    TestBed.inject(Location).subscribe(router)
    await press('enter')
    expect([isMarked(), location.pathname + location.search]).toEqual([true, '/tree?gen=5'])

    await popped(() => history.back())
    expect([isWhole(), isMarked()]).toEqual([false, false])
    expect(location.pathname + location.search).toBe('/tree?gen=5')
    expect(document.activeElement).toBe(button('enter'))
    // The router would go to the address from before the mode.
    expect(router).not.toHaveBeenCalled()
  })

  it('test_the_page_keeps_the_address_that_it_had_in_the_mode', async () => {
    const { press, popped } = await render()
    for (const leave of [() => history.back(), () => fixture!.componentInstance.frame()!.leave()]) {
      await press('enter')
      // As the router writes a choice.
      history.replaceState({ navigationId: 9 }, '', '/tree?gen=8')
      expect(isMarked()).toBe(false)
      // The router of a test has another history: what counts is that it is done.
      await TestBed.inject(Router).navigateByUrl('/tree', { onSameUrlNavigation: 'reload' })
      expect(isMarked()).toBe(true)
      await popped(leave)

      expect(location.search).toBe('?gen=8')
      expect(history.state).toEqual({ navigationId: 9 })
    }
  })

  it('test_entering_twice_never_stacks_entries', async () => {
    const { press, popped, button } = await render()
    await press('enter')
    const length = history.length
    await popped(() => button('leave')!.click())
    await press('enter')
    expect(history.length).toBe(length)
    await popped(() => history.back())

    expect(history.state).toEqual({ navigationId: 7 })
  })

  it('test_entering_again_before_the_browser_has_gone_back_still_has_its_entry', async () => {
    const { press, popped, isWhole } = await render()
    await press('enter')
    await popped(() => {
      const frame = fixture!.componentInstance.frame()!
      frame.leave()
      frame.enter()
    })
    expect([isWhole(), isMarked()]).toEqual([true, true])
    await popped(() => history.back())
    expect([isWhole(), isMarked(), history.state.navigationId]).toEqual([false, false, 7])
  })

  it('test_going_forward_to_a_mode_that_is_over_stays_in_the_page', async () => {
    const { press, popped, button, isWhole } = await render()
    await press('enter')
    await popped(() => button('leave')!.click())
    await popped(() => history.forward())
    await vi.waitFor(() => expect(isMarked()).toBe(false))

    expect([isWhole(), history.state.navigationId]).toEqual([false, 7])
  })

  it('test_a_page_loaded_again_in_the_mode_starts_outside_it', async () => {
    history.pushState({ navigationId: 6 }, '', '/tree?gen=5')
    const { isWhole } = await render({ state: { [STAGE_ENTRY]: true }, address: '/tree?gen=8' })
    await vi.waitFor(() => expect(isMarked()).toBe(false))

    expect(isWhole()).toBe(false)
    // One step nearer to where the reader came from, with what the mode showed.
    expect([history.state, location.search]).toEqual([{ navigationId: 7 }, '?gen=8'])
  })

  it('test_the_real_full_screen_begins_and_ends_with_the_mode', async () => {
    screen = installFakeFullscreen()
    const { press, isWhole, button, popped } = await render()
    await press('enter')
    expect([screen.isOn(), document.fullscreenElement]).toEqual([true, document.documentElement])

    await popped(() => screen!.leaveByBrowser())
    expect([isWhole(), screen.left.mock.calls.length]).toEqual([false, 0])

    await press('enter')
    await popped(() => button('leave')!.click())
    expect([isWhole(), screen.isOn()]).toEqual([false, false])

    await press('enter')
    await popped(() => history.back())
    expect([isWhole(), screen.isOn()]).toEqual([false, false])
  })

  it('test_a_back_that_first_ends_the_real_full_screen_is_one_step', async () => {
    screen = installFakeFullscreen()
    const { press, isWhole, popped, button } = await render()
    await press('enter')
    // Chosen in the mode.
    history.replaceState({ navigationId: 9 }, '', '/tree?gen=8')
    await TestBed.inject(Router).navigateByUrl('/tree', { onSameUrlNavigation: 'reload' })
    await popped(() => {
      screen!.leaveByBrowser()
      history.back()
    })
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect([isWhole(), isMarked(), history.state.navigationId]).toEqual([false, false, 9])
    expect(location.search).toBe('?gen=8')

    // In again before it was sure that nobody goes back.
    await press('enter')
    const length = history.length
    screen.leaveByBrowser()
    fixture!.componentInstance.frame()!.enter()
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect([isWhole(), isMarked(), history.length]).toEqual([true, true, length])
    await popped(() => button('leave')!.click())
    expect(isMarked()).toBe(false)
  })

  it('test_a_browser_that_refuses_the_full_screen_still_has_the_mode', async () => {
    screen = installFakeFullscreen({ isRefused: true })
    const { press, isWhole, escape } = await render()
    await press('enter')
    expect([screen.asked.mock.calls.length, isWhole(), screen.isOn()]).toEqual([1, true, false])
    await escape()
    expect([isWhole(), screen.left.mock.calls.length]).toEqual([false, 0])
  })

  it('test_a_full_screen_that_comes_too_late_is_given_back', async () => {
    screen = installFakeFullscreen()
    const { settle } = await render()
    const frame = fixture!.componentInstance.frame()!
    frame.enter()
    frame.leave()
    await settle()
    await vi.waitFor(() => expect(screen!.left).toHaveBeenCalled())
    expect([frame.isWhole(), screen.isOn()]).toEqual([false, false])
  })

  it('test_a_page_that_goes_away_gives_the_screen_back', async () => {
    screen = installFakeFullscreen()
    const { press, settle } = await render()
    await press('enter')
    fixture!.componentInstance.isShown.set(false)
    await settle()
    expect(screen.isOn()).toBe(false)
  })
})
