import { ChangeDetectionStrategy, Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { RtStageControlsComponent, type StageAction } from './stage-controls.component'
import { RtStageFrameComponent } from './stage-frame.component'
import { RtStageToggleComponent } from './stage-toggle.component'

const ACTIONS: StageAction[] = [
  { id: 'near', icon: 'plus', label: 'Nearer', testId: 'near' },
  { id: 'more', icon: 'arrow-up', label: 'Open more', testId: 'more', isExtra: true, isOff: true },
]

@Component({
  imports: [RtStageControlsComponent, RtStageFrameComponent, RtStageToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stage-frame enterLabel="Whole screen" leaveLabel="Back">
      <rt-stage-controls [actions]="actions" wholeLabel="Screen" (act)="asked.push($event)" />
      <rt-stage-toggle inRow="round" />
    </rt-stage-frame>
  `,
})
class Drawing {
  readonly actions = ACTIONS
  readonly asked: string[] = []
}

describe('RtStageControls', () => {
  const root = document.documentElement

  async function render(isDesktop: boolean) {
    root.style.setProperty('--breakpoint-desktop', '64rem')
    vi.stubGlobal('matchMedia', () => ({
      matches: isDesktop,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }))
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', children: [] }])] })
    const fixture = TestBed.createComponent(Drawing)
    document.body.append(fixture.nativeElement)
    await fixture.whenStable()
    const controls = (fixture.nativeElement as HTMLElement).querySelector('rt-stage-controls')!
    const buttons = () => [...controls.querySelectorAll('button')]
    return { fixture, controls, buttons }
  }

  afterEach(() => {
    root.style.removeProperty('--breakpoint-desktop')
    vi.unstubAllGlobals()
    document.body.replaceChildren()
  })

  it('test_nothing_floats_over_a_drawing_in_the_page_of_a_phone', async () => {
    const { controls, buttons } = await render(false)

    expect(buttons()).toEqual([])
    expect(controls.classList).toContain('hidden')
  })

  it('test_a_desktop_has_pills_that_say_what_they_do_with_the_whole_screen_last', async () => {
    const { buttons, fixture } = await render(true)

    // What is an extra waits behind "Más opciones".
    expect(buttons().map((one) => one.textContent.trim())).toEqual(['Nearer', 'Screen'])
    for (const one of buttons()) expect(one.classList).toContain('min-h-11')
    buttons()[0].click()
    expect(fixture.componentInstance.asked).toEqual(['near'])
  })

  it('test_over_the_whole_screen_every_action_is_a_round_button_with_a_name', async () => {
    const { fixture, buttons } = await render(false)
    fixture.nativeElement.querySelector('[data-testid="stage.enter"]').click()
    await fixture.whenStable()

    const names = buttons().map((one) =>
      one.querySelector('[aria-label]')!.getAttribute('aria-label')
    )
    expect(names).toEqual(['Nearer', 'Open more'])
    expect(buttons().map(({ disabled }) => disabled)).toEqual([false, true])
  })
})
