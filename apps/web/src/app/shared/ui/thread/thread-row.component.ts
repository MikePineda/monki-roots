import { NgTemplateOutlet } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core'
import { RouterLink } from '@angular/router'
import type { BranchSlot } from '../branch/branch'
import { BRANCH_FILLS } from '../branch/branch-fill'
import type { CenturyStep } from '../century/century-fill'
import { RtIconComponent } from '../icon/icon.component'
import { RtPortraitComponent, type PortraitSource } from '../portrait/portrait.component'
import { RtCenturyRulerComponent, type ThreadStretch } from './century-ruler.component'
import { RtThreadComponent } from './thread.component'

const NODE = 'absolute top-[0.84375rem] size-[0.9375rem] rounded-full '

/**
 * One person of an `rt-thread`. What comes before the person goes inside, in
 * this order: an `<rt-event-note>` and the `<rt-legend-marker>`, so the list
 * has as many items as persons.
 *
 * With a `link` the whole row leads to the person; without one it is plain
 * text that nobody can press or focus.
 */
@Component({
  selector: 'li[rt-thread-row]',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    RtCenturyRulerComponent,
    RtIconComponent,
    RtPortraitComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block [&>rt-legend-marker]:mb-2' },
  template: `
    <ng-content select="rt-event-note" />
    <ng-content select="rt-legend-marker" />
    <div #person class="relative min-h-(--row)">
      <rt-century-ruler
        [branch]="branch()"
        [century]="century()"
        [mark]="mark()"
        [legendary]="legendary()"
        [stretch]="stretch()"
        [compact]="compact()"
      />
      <span aria-hidden="true" [class]="nodeClasses()"></span>
      @if (link(); as link) {
        <a
          #anchor
          [class]="
            'ring-inside relative block py-2 pr-8 wrap-anywhere transition-colors hover:bg-surface-2 ' +
            indent()
          "
          [routerLink]="link"
          (keyup)="showTop($event, anchor)"
        >
          <ng-container [ngTemplateOutlet]="words" />
          <rt-icon class="absolute top-5 right-0 text-accent" name="chevron-right" />
        </a>
      } @else {
        <div [class]="'py-2 wrap-anywhere ' + indent()">
          <ng-container [ngTemplateOutlet]="words" />
        </div>
      }
    </div>
    <ng-template #words>
      @if (portrait(); as portrait) {
        <!-- The text goes around it: the column of the thread is narrow. -->
        <rt-portrait class="float-right -mb-1 ml-3" size="small" alt="" [source]="portrait" />
      }
      <span [class]="nameClasses()">{{ name() }}</span>
      <span class="type-year block text-ink-2">{{ detail() }}</span>
      @if (note()) {
        <span class="type-caption block text-ink-3">{{ note() }}</span>
      }
    </ng-template>
  `,
})
export class RtThreadRowComponent {
  readonly name = input.required<string>()
  /** Years and place. */
  readonly detail = input.required<string>()
  /** A quiet third line, such as the generation. */
  readonly note = input<string>()
  /** The person of the row, at its end: names begin at the same edge with and without it. */
  readonly portrait = input<PortraitSource>()
  /** The branch the thread climbs. Its name is told once, above the thread. */
  readonly branch = input.required<BranchSlot | null>()
  readonly century = input<CenturyStep | null>(null)
  /** Name of the century, in the row where the line enters it. */
  readonly mark = input<string | null>(null)
  readonly stretch = input<ThreadStretch>('through')
  /** The person everything is seen from. */
  readonly origin = input(false)
  /** Past the legendary line: hollow node, italic name, dashed lines. */
  readonly legendary = input(false)
  readonly link = input<string>()

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly person = viewChild<ElementRef<HTMLElement>>('person')

  protected readonly compact = inject(RtThreadComponent).compact
  protected readonly indent = computed(() =>
    this.compact() ? 'pl-[min(1.875rem,38px)]' : 'pl-[6.75rem]'
  )
  protected readonly nameClasses = computed(
    () =>
      `block ${this.compact() ? '' : 'hyphens-auto '}${this.legendary() ? 'type-name-legendary text-ink-2' : 'type-name-row text-ink-1'}`
  )
  protected readonly nodeClasses = computed(() => {
    const branch = this.branch()
    const fill = this.origin() ? 'bg-ink-1' : branch === null ? 'bg-ink-2' : BRANCH_FILLS[branch]
    return (
      NODE +
      (this.compact() ? 'left-0 ' : 'left-[4.8125rem] ') +
      (this.legendary()
        ? `border-2 border-dashed border-ink-3 ${this.compact() ? 'bg-surface-1' : 'bg-surface-0'}`
        : // The halo is the ground it stands on: the short thread is on a card.
          `border-3 ${this.compact() ? 'border-surface-1' : 'border-surface-0'} ${fill}`)
    )
  })

  /** Where the person is on the screen, without the event and the separator above. */
  box(): DOMRect {
    return (this.person()?.nativeElement ?? this.host).getBoundingClientRect()
  }

  /**
   * With a large text a row can be taller than the room between the running head and the
   * navigation at the foot. A browser
   * brings what gets the focus into view by its nearest edge, and coming from below that is
   * the foot of the row: its name stays under the head. The key that brought the focus shows
   * the top; a finger or a pointer is left alone, the page must not move under it.
   */
  protected showTop(event: KeyboardEvent, link: HTMLElement): void {
    if (event.key !== 'Tab') return
    const view = link.ownerDocument.defaultView!
    const page = view.getComputedStyle(link.ownerDocument.documentElement)
    // What the head takes at the top and the navigation of a phone at the foot; `auto` is none.
    const taken = [page.scrollPaddingTop, page.scrollPaddingBottom]
      .map(parseFloat)
      .reduce((sum, part) => sum + (Number.isFinite(part) ? part : 0), 0)
    const room = view.innerHeight - taken
    if (link.getBoundingClientRect().height > room) link.scrollIntoView({ block: 'start' })
  }

  /** Takes the reader here: the row at the top of the view, and the focus on its link. */
  reveal(): void {
    this.host.scrollIntoView({ block: 'start' })
    this.host.querySelector('a')?.focus({ preventScroll: true })
  }
}
