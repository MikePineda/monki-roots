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
import { BRANCH_TINTS } from '../branch/branch-tint'
import { RtIconComponent } from '../icon/icon.component'
import { RtPortraitComponent, type PortraitSource } from '../portrait/portrait.component'
import { RtThreadLineComponent, type ThreadStretch } from './thread-line.component'
import { RtThreadComponent } from './thread.component'

const NODE = 'absolute top-[0.84375rem] left-0 size-[0.9375rem] rounded-full '
/** In pixels, so that a large text leaves the room to the name. */
const NUMBER =
  'type-label inline-flex size-11 shrink-0 items-center justify-center rounded-full tabular-nums '

/**
 * One person of an `rt-thread`. What comes before the person goes inside, in
 * this order: an `<rt-event-note>` and the `<rt-legend-marker>`, so the list
 * has as many items as persons.
 *
 * The number of the generation stands in a circle before the name, and `numberLabel` says it in
 * words to whoever cannot see it. Where the text is too large for both side by side, the
 * words go under the circle.
 *
 * With a `link` the whole row leads to the person; without one it is plain
 * text that nobody can press or focus.
 */
@Component({
  selector: 'li[rt-thread-row]',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    RtIconComponent,
    RtPortraitComponent,
    RtThreadLineComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'hostClasses()' },
  template: `
    <ng-content select="rt-event-note" />
    <ng-content select="rt-legend-marker" />
    <div #person [class]="compact() ? 'relative min-h-(--row)' : '@container'">
      @if (compact()) {
        <rt-thread-line [branch]="branch()" [legendary]="legendary()" [stretch]="stretch()" />
        <span aria-hidden="true" [class]="nodeClasses()"></span>
      }
      @if (link(); as link) {
        <a
          #anchor
          [class]="'ring-inside transition-colors hover:bg-surface-2 ' + rowClasses()"
          [routerLink]="link"
          (keyup)="showTop($event, anchor)"
        >
          <ng-container [ngTemplateOutlet]="words" />
          <rt-icon
            [class]="
              'text-accent ' +
              (compact()
                ? 'absolute top-5 right-0'
                : '@max-words:absolute @max-words:top-4 @max-words:right-0')
            "
            name="chevron-right"
          />
        </a>
      } @else {
        <div [class]="rowClasses()">
          <ng-container [ngTemplateOutlet]="words" />
        </div>
      }
    </div>
    <ng-template #words>
      @if (!compact()) {
        <span aria-hidden="true" [class]="numberClasses()">{{ number() }}</span>
      }
      <span class="block min-w-0 flex-1 @max-words:order-last @max-words:basis-full">
        @if (numberLabel()) {
          <span class="sr-only">{{ numberLabel() }}</span>&ngsp;
        }
        <span [class]="nameClasses()">{{ name() }}</span>&ngsp;
        <span class="type-year block text-ink-2">{{ detail() }}</span>&ngsp;
        @if (note()) {
          <span class="type-caption block text-ink-2">{{ note() }}</span>
        }
      </span>
      @if (portrait(); as portrait) {
        <rt-portrait size="small" alt="" [source]="portrait" />
      }
    </ng-template>
  `,
})
export class RtThreadRowComponent {
  readonly name = input.required<string>()
  /** The number of the generation, or "Tú". A compact thread has none. */
  readonly number = input('')
  /** The number in words, before the name: "Generación 5". */
  readonly numberLabel = input<string>()
  /** The years, and what they are to you. */
  readonly detail = input.required<string>()
  /** A quiet third line, such as where they were born. */
  readonly note = input<string>()
  /** The person of the row, at its end: names begin at the same edge with and without it. */
  readonly portrait = input<PortraitSource>()
  /** The branch the thread climbs. Its name is told once, above the thread. */
  readonly branch = input.required<BranchSlot | null>()
  readonly stretch = input<ThreadStretch>('through')
  /** The person everything is seen from. */
  readonly origin = input(false)
  /** Past the legendary line: a dashed ring, the name in italics. */
  readonly legendary = input(false)
  readonly link = input<string>()

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly person = viewChild<ElementRef<HTMLElement>>('person')

  protected readonly compact = inject(RtThreadComponent).compact
  protected readonly hostClasses = computed(() =>
    this.compact()
      ? 'block [&>rt-legend-marker]:mb-2'
      : // The rule of the legend stands in place of the hairline.
        'block border-hairline not-first:border-t has-[>rt-legend-marker]:border-t-0'
  )
  protected readonly rowClasses = computed(() =>
    this.compact()
      ? 'relative block py-2 pr-8 pl-[min(1.875rem,38px)] wrap-anywhere'
      : 'relative flex min-h-(--row) items-center gap-3 py-2 wrap-break-word text-ink-1 @max-words:flex-wrap'
  )
  protected readonly numberClasses = computed(() => {
    const branch = this.branch()
    if (this.legendary()) return NUMBER + 'border-2 border-dashed border-ink-3 text-ink-2'
    if (this.origin()) return NUMBER + 'bg-warm-soft'
    return NUMBER + (branch === null ? 'bg-surface-2' : BRANCH_TINTS[branch])
  })
  protected readonly nameClasses = computed(
    () =>
      `block ${this.legendary() ? 'type-name-legendary text-ink-2' : 'type-name-row text-ink-1'}`
  )
  protected readonly nodeClasses = computed(() => {
    const branch = this.branch()
    const fill = this.origin() ? 'bg-ink-1' : branch === null ? 'bg-ink-2' : BRANCH_FILLS[branch]
    return (
      NODE +
      (this.legendary()
        ? `border-2 border-dashed border-ink-3 bg-surface-1`
        : // The halo is the ground it stands on: the short thread is on a card.
          `border-3 border-surface-1 ${fill}`)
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
