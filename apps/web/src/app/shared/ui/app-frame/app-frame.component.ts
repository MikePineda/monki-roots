import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  viewChild,
} from '@angular/core'
import { NEWS_PLACE } from '../news/news-place'

/**
 * How tall the top line and what stands at the foot (the navigation, and news over it) are now, for the `scroll-padding` of
 * `styles.css` and for whatever a page keeps at the top or the foot of the window: a larger
 * text, or a second row under the top line, makes them taller than their tokens.
 */
const TOP = '--frame-top'
const FOOT = '--frame-foot'
/** How wide the rail is now (nothing on a phone), for what a page fixes to the window. */
const LEFT = '--frame-left'

/** On a phone the sheet about whoever was chosen in a drawing has the foot for itself. */
const NEWS =
  `${NEWS_PLACE} has-[rt-news]:px-2 desktop:has-[rt-news]:pr-6 ` +
  'max-desktop:group-has-[rt-person-peek]/frame:hidden max-desktop:group-has-[rt-place-peek]/frame:hidden'

/** The gutter of a phone, never under a notch, and the padding of a desktop beside each rail. */
const GUTTER =
  'pr-[max(--spacing(4),env(safe-area-inset-right))] pl-[max(--spacing(4),env(safe-area-inset-left))] ' +
  'desktop:pr-6 desktop:pl-6 wide:pr-(--page-pad-desktop) wide:pl-(--page-pad-desktop)'
/** The one column of a phone, centred past its limit. */
const COLUMN = 'mx-auto w-full max-w-(--column-max)'
/** The content of a desktop: as wide as the rail leaves it, up to its own limit. */
const WIDE = `${COLUMN} desktop:max-w-(--content-max)`

/**
 * The frame of every page after the first visit. It only gives the regions their place:
 *
 * - `rtFrameRail`: the rail, from a desktop on. At the left, as tall as the window, narrow
 *   until there is room for its words. Narrow, it is 88px with the text of the browser and
 *   grows with a larger one (5.5rem), or a word under an icon would break by syllables.
 * - `rtFrameTopLine`: who looks and the search. It does not scroll away.
 * - `rtFrameNotice`: what the app says at the top of any page. It takes no room while it
 *   holds no `rt-note`, so a live region can wait there.
 * - the page itself, in the one `<main>`.
 * - `rtFrameNews`: an `rt-news`, in sight wherever the page is scrolled: over the navigation
 *   of a phone, in the right corner of a desktop. It is in the flow, so the page ends above it.
 * - `rtFrameNav`: the bottom navigation, below a desktop. It pads itself over the safe
 *   area, since its paper reaches the edge of the screen.
 *
 * Below a desktop the page is one column, and from there on as wide as the window leaves it,
 * up to a limit. A page that has nothing to put beside itself keeps the one column on a
 * desktop as well (`column`), centred in what the rail leaves; the top line keeps its width. The document is the one thing that scrolls, so the browser keeps its own
 * bars, its find and its way back to a place; `styles.css` keeps what gets the focus clear
 * of the top line and of the navigation, as tall as they are now. The rail and the navigation are both in the page
 * and one of them is not displayed: nobody reads or reaches that one.
 *
 * The page is a column whose children keep their height. One that should reach the foot of
 * the window takes the room that is left: `<rt-stack fill>`, or an `<rt-split>` of a stage
 * and its panel.
 *
 * With `skipLabel` the first stop of the keyboard is a button that goes past rail and top
 * line to the page.
 */
@Component({
  selector: 'rt-app-frame',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'group/frame flex min-h-dvh w-full' },
  template: `
    @if (skipLabel(); as label) {
      <!-- Above the window until it has the focus: it is for the keyboard and for a reader. -->
      <button
        type="button"
        class="type-body-strong fixed top-[max(--spacing(2),env(safe-area-inset-top))] left-[max(--spacing(2),env(safe-area-inset-left))] z-20 flex min-h-(--target) -translate-y-[200%] cursor-pointer items-center rounded-full border border-hairline-strong bg-surface-0 px-6 text-accent focus-visible:translate-y-0"
        (click)="page.focus()"
      >
        {{ label }}
      </button>
    }
    <div
      #rail
      class="sticky top-0 h-dvh w-[max(var(--rail-narrow),5.5rem)] shrink-0 overflow-y-auto max-desktop:hidden wide:w-(--rail)"
      data-region="rail"
    >
      <ng-content select="[rtFrameRail]" />
    </div>
    <div class="flex min-w-0 flex-1 flex-col">
      <!-- On a desktop over the news as well: the answers of its search hang down to them. -->
      <header
        #top
        [class]="
          'sticky top-0 z-10 desktop:z-15 bg-surface-0 pt-[env(safe-area-inset-top)] ' +
          (ownTop() ? 'max-desktop:hidden ' : '') +
          gutter
        "
      >
        <div
          [class]="
            wide + ' grid min-h-(--top-line) items-center desktop:min-h-(--top-line-desktop)'
          "
          data-region="top-line"
        >
          <ng-content select="[rtFrameTopLine]" />
        </div>
      </header>
      <main
        #page
        tabindex="-1"
        [class]="'flex flex-1 flex-col pt-1 pb-6 outline-none desktop:pt-5 ' + gutter"
      >
        <div
          [class]="(column() ? narrow : wide) + ' flex flex-1 flex-col'"
          [attr.data-column]="column() ? '' : null"
          data-region="content"
        >
          <!-- In the page before it says anything, and with room under it only then. -->
          <div class="has-[rt-note]:pb-4"><ng-content select="[rtFrameNotice]" /></div>
          <ng-content />
        </div>
      </main>
      <!-- A press beside the news is for the page behind. -->
      <div class="pointer-events-none sticky bottom-0 z-10">
        <div #news [class]="newsPlace"><ng-content select="[rtFrameNews]" /></div>
        <div #foot class="pointer-events-auto desktop:hidden" data-region="nav">
          <ng-content select="[rtFrameNav]" />
        </div>
      </div>
    </div>
  `,
})
export class RtAppFrameComponent {
  /** What the button that skips to the page says. Without it there is no such button. */
  readonly skipLabel = input<string>()
  /** The page keeps the one column of a phone on a desktop as well. */
  readonly column = input(false)
  /** On a phone the page has a line of its own in place of the top line, as the search does. */
  readonly ownTop = input(false)

  protected readonly gutter = GUTTER
  protected readonly narrow = COLUMN
  protected readonly wide = WIDE
  protected readonly newsPlace = NEWS
  private readonly rail = viewChild.required<ElementRef<HTMLElement>>('rail')
  private readonly top = viewChild.required<ElementRef<HTMLElement>>('top')
  private readonly news = viewChild.required<ElementRef<HTMLElement>>('news')
  private readonly foot = viewChild.required<ElementRef<HTMLElement>>('foot')

  constructor() {
    const root = inject(DOCUMENT).documentElement
    const destroyRef = inject(DestroyRef)
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return
      const [top, foot] = [this.top().nativeElement, this.foot().nativeElement]
      const [rail, news] = [this.rail().nativeElement, this.news().nativeElement]
      const height = (part: HTMLElement) => part.getBoundingClientRect().height || 0
      const observer = new ResizeObserver(() => {
        root.style.setProperty(TOP, `${top.getBoundingClientRect().height}px`)
        // Of the navigation nothing on a desktop, where it is not displayed.
        root.style.setProperty(FOOT, `${height(news) + height(foot)}px`)
        // Nothing on a phone, where the rail is not displayed.
        root.style.setProperty(LEFT, `${rail.getBoundingClientRect().width}px`)
      })
      for (const part of [top, foot, rail, news]) observer.observe(part)
      destroyRef.onDestroy(() => {
        observer.disconnect()
        for (const name of [TOP, FOOT, LEFT]) root.style.removeProperty(name)
      })
    })
  }
}
