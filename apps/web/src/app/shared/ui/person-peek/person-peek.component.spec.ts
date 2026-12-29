import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { RtStageFrameComponent } from '../stage-frame/stage-frame.component'
import { RtStageToggleComponent } from '../stage-frame/stage-toggle.component'
import { RtPersonPeekComponent } from './person-peek.component'

@Component({
  imports: [RtPersonPeekComponent, RtStageFrameComponent, RtStageToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stage-frame enterLabel="Whole screen" leaveLabel="Back">
      <rt-stage-toggle />
      @if (isShown()) {
        <rt-person-peek
          label="Whom you chose"
          name="Zelpha Glimworth"
          [face]="{ initials: 'ZG' }"
          detail="1874–1951 · Georgia"
          relation="She is your grandmother."
          [branch]="{ slot: 2, name: 'Father’s mother' }"
          closeLabel="Close"
          (dismiss)="isShown.set(false)"
        >
          <a href="/zelpha">See her page</a>
        </rt-person-peek>
      }
    </rt-stage-frame>
  `,
})
class Drawing {
  readonly isShown = signal(true)
  readonly frame = viewChild.required(RtStageFrameComponent)
}

describe('RtPersonPeek', () => {
  async function render() {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', children: [] }])] })
    const fixture = TestBed.createComponent(Drawing)
    document.body.append(fixture.nativeElement)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    return { fixture, host, peek: () => host.querySelector('rt-person-peek') }
  }

  afterEach(() => document.body.replaceChildren())

  it('test_it_says_who_was_chosen_what_they_are_to_the_reader_and_the_ways_on', async () => {
    const { peek } = await render()

    expect(peek()!.getAttribute('role')).toBe('group')
    expect(peek()!.getAttribute('aria-label')).toBe('Whom you chose')
    expect(peek()!.querySelector('[role="heading"]')!.textContent.trim()).toBe('Zelpha Glimworth')
    expect(peek()!.textContent).toContain('1874–1951 · Georgia')
    expect(peek()!.querySelector('rt-relation-pill')!.textContent).toContain('your grandmother')
    // The page comes first, and nothing is behind a veil.
    expect([...peek()!.querySelectorAll('a, button')].map((one) => one.textContent.trim())).toEqual(
      ['See her page', 'Close']
    )
    expect(peek()!.querySelector('dialog')).toBeNull()
  })

  it('test_the_drawing_knows_what_stands_over_it_until_it_is_closed', async () => {
    const { fixture, peek } = await render()
    const { standing } = fixture.componentInstance.frame()
    expect(standing()).toBe(peek())

    peek()!.querySelector('button')!.click()
    await fixture.whenStable()
    expect(peek()).toBeNull()
    expect(standing()).toBeNull()
  })

  it('test_a_desktop_shows_it_only_while_the_drawing_has_the_whole_screen', async () => {
    const { fixture, host, peek } = await render()
    expect(peek()!.classList).toContain('desktop:hidden')

    host.querySelector<HTMLElement>('[data-testid="stage.enter"]')!.click()
    await fixture.whenStable()
    expect(peek()!.classList).not.toContain('desktop:hidden')
    expect([...peek()!.classList]).toEqual(expect.arrayContaining(['fixed', 'visible']))
  })
})
