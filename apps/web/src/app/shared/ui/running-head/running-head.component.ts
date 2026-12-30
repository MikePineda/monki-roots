import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core'

/** Something the running head can find on the screen: a heading, or a row of a long list. */
export interface OnScreen {
  box(): DOMRect
}

/**
 * From a desktop on it stands in the column it is written in, a box without height that stays
 * under the top line: the column says where its edges are, whatever is beside it.
 */
const IN_ITS_COLUMN =
  'contents desktop:sticky desktop:top-(--frame-top,0px) desktop:z-10 desktop:block desktop:h-0'
/** On a phone it goes from edge to edge of the window; on a desktop its column places it. */
const BAR =
  'fixed right-0 left-(--frame-left,0px) top-(--frame-top,0px) z-10 mx-auto max-w-(--column-max) px-4 ' +
  'pt-(--frame-safe-top,env(safe-area-inset-top)) desktop:static desktop:max-w-none '

/** Its measured height, for the `scroll-padding-top` of `styles.css`: it grows with the text. */
const HEIGHT = '--running-head'

/**
 * The line at the top of the screen that says where the reader is, as the
 * running head of a book does, with one action: a `<button rt-button>`, or
 * one with `rtRunningHeadBack` before the text. It comes once `after` has
 * scrolled away and goes when it returns.
 *
 * In the frame of the app it stands under the top line (`--frame-top`); anywhere else at the
 * top of the window. On a desktop it has the left and right edges of the column it is written
 * in, so it goes first in that column; `inCard` when that is a card with the padding of `rows`.
 *
 * `position` is the first of `passes` that starts below it, so it never covers the
 * row it names. It is plain text, not a live region: it changes with every
 * row, and a screen reader already reads the rows.
 */
@Component({
  selector: 'rt-running-head',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // It takes no room in the page: no box on a phone, and one without height on a desktop.
  host: { '[class]': 'place()', '[attr.data-shown]': 'shown() ? "" : null' },
  template: `
    @if (shown() || still()) {
      <div
        #line
        [class]="
          'border-b border-hairline-strong bg-surface-0 ' +
          (still() ? '' : bar + (inCard() ? 'desktop:-mx-4' : 'desktop:mx-0 desktop:px-0'))
        "
      >
        <div class="flex min-h-(--row) flex-wrap items-center gap-x-3">
          <ng-content select="[rtRunningHeadBack]" />
          <!-- The whole text is in the page: here a long name ends after two lines. -->
          <p class="min-w-0 flex-1 basis-[min-content]">
            <span [class]="'line-clamp-2 wrap-break-word ' + textClasses()">{{ text() }}</span>
          </p>
          <ng-content />
        </div>
      </div>
    }
  `,
})
export class RtRunningHeadComponent {
  readonly text = input.required<string>()
  /** A name is set in the serif, a place in a list in the sans. */
  readonly kind = input<'name' | 'legendary' | 'place'>('place')
  /** It comes when this has scrolled away. */
  readonly after = input<OnScreen>()
  /** The rows it runs over, from the top. */
  readonly passes = input<readonly OnScreen[]>([])
  /** Which of them is at the top of the view. */
  readonly position = model(0)
  /** Its column is an `rt-card` of rows: it reaches the edges of the card, over its padding. */
  readonly inCard = input(false, { transform: booleanAttribute })
  /** Always there and in its place, as the kit shows it. */
  readonly still = input(false)

  protected readonly bar = BAR
  protected readonly place = computed(() => (this.still() ? 'contents' : IN_ITS_COLUMN))
  protected readonly shown = signal(false)
  private readonly root = inject(DOCUMENT).documentElement
  private readonly line = viewChild<ElementRef<HTMLElement>>('line')

  constructor() {
    const view = inject(DOCUMENT).defaultView!
    const measure = () => this.measure()
    view.addEventListener('scroll', measure, { passive: true })
    view.addEventListener('resize', measure)
    // The page also grows without a scroll: what loads late, or a larger text.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(view.document.body)
    inject(DestroyRef).onDestroy(() => {
      view.removeEventListener('scroll', measure)
      view.removeEventListener('resize', measure)
      observer?.disconnect()
      this.root.style.removeProperty(HEIGHT)
    })
    // Other rows, or the bar just came: its height decides which row is below it.
    afterRenderEffect(measure)
  }

  protected textClasses(): string {
    return {
      name: 'type-name-row text-ink-1',
      legendary: 'type-name-legendary text-ink-2',
      place: 'type-body-strong text-ink-1 tabular-nums',
    }[this.kind()]
  }

  private measure(): void {
    const after = this.after()
    const passes = this.passes()
    const bar = this.line()
    // Under the top line of the app, what scrolled past its foot is out of sight already.
    const top = Number.parseFloat(this.root.style.getPropertyValue('--frame-top')) || 0
    const isShown = after !== undefined && after.box().bottom < top
    this.shown.set(isShown)
    const edge = isShown ? (bar?.nativeElement.getBoundingClientRect().bottom ?? 0) : 0
    if (edge > 0) this.root.style.setProperty(HEIGHT, `${edge}px`)
    else this.root.style.removeProperty(HEIGHT)
    if (isShown && passes.length > 0) this.position.set(firstBelow(passes, edge))
  }
}

/** By halves, because a line has hundreds of rows and this runs on every scroll. The last one at the end. */
function firstBelow(rows: readonly OnScreen[], edge: number): number {
  let [from, to] = [0, rows.length - 1]
  while (from < to) {
    const middle = (from + to) >> 1
    if (rows[middle].box().top >= edge) to = middle
    else from = middle + 1
  }
  return from
}
