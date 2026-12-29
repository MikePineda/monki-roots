import { ChangeDetectionStrategy, Component, input } from '@angular/core'

/** The gutter of a phone, never under a notch, and the padding of a desktop beside each rail. */
const GUTTER =
  'pr-[max(--spacing(4),env(safe-area-inset-right))] pl-[max(--spacing(4),env(safe-area-inset-left))] ' +
  'desktop:pr-6 desktop:pl-6 wide:pr-(--page-pad-desktop) wide:pl-(--page-pad-desktop)'
/** The one column of a phone, and the content of a desktop: both centred past their limit. */
const COLUMN = 'mx-auto w-full max-w-(--column-max) desktop:max-w-(--content-max)'

/**
 * The frame of every page after the first visit. It only gives the regions their place:
 *
 * - `rtFrameRail`: the rail, from a desktop on. At the left, as tall as the window, narrow
 *   until there is room for its words.
 * - `rtFrameTopLine`: who looks and the search. It does not scroll away.
 * - the page itself, in the one `<main>`.
 * - `rtFrameNav`: the bottom navigation, below a desktop. It pads itself over the safe
 *   area, since its paper reaches the edge of the screen.
 *
 * Below a desktop the page is one column, and from there on as wide as the window leaves it,
 * up to a limit. The document is the one thing that scrolls, so the browser keeps its own
 * bars, its find and its way back to a place; `styles.css` keeps what gets the focus clear
 * of the top line and of the navigation. The rail and the navigation are both in the page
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
  host: { class: 'flex min-h-dvh w-full' },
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
      class="sticky top-0 h-dvh w-(--rail-narrow) shrink-0 overflow-y-auto max-desktop:hidden wide:w-(--rail)"
      data-region="rail"
    >
      <ng-content select="[rtFrameRail]" />
    </div>
    <div class="flex min-w-0 flex-1 flex-col">
      <header [class]="'sticky top-0 z-10 bg-surface-0 pt-[env(safe-area-inset-top)] ' + gutter">
        <div
          [class]="
            column + ' grid min-h-(--top-line) items-center desktop:min-h-(--top-line-desktop)'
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
        <div [class]="column + ' flex flex-1 flex-col'" data-region="content">
          <ng-content />
        </div>
      </main>
      <div class="sticky bottom-0 z-10 desktop:hidden" data-region="nav">
        <ng-content select="[rtFrameNav]" />
      </div>
    </div>
  `,
})
export class RtAppFrameComponent {
  /** What the button that skips to the page says. Without it there is no such button. */
  readonly skipLabel = input<string>()

  protected readonly gutter = GUTTER
  protected readonly column = COLUMN
}
