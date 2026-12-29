import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core'
import { RouterLink, RouterLinkActive } from '@angular/router'
import { isDesktopWide } from '../breakpoint/desktop-width'
import type { Face } from '../face/face'
import { RtFaceComponent } from '../face/face.component'
import type { IconName } from '../icon/icon-names'
import { RtIconCircleComponent } from '../icon/icon-circle.component'
import { RtIconComponent } from '../icon/icon.component'
import { onSlashKey } from '../keyboard/slash-key'
import { RtStatePillComponent } from '../state-pill/state-pill.component'

/**
 * Who looks at the tree, in the words of each size of screen. The four who can look
 * (somebody of the tree, somebody the tree does not have, anybody who sees it as another
 * person, whoever only looks) differ in these words and in nothing else.
 */
export interface TopLineWho {
  /** The face of a person. Without one, `icon` stands in a circle of the warm wash. */
  face?: Face | null
  icon?: IconName
  /** The chip of a phone, and of a desktop whose line is short of room: "Tú", "Como Krellia", "Solo miras". */
  short: string
  /** Under it on the chip: the first name of whoever said "it's me". */
  shortDetail?: string
  /** A desktop, over the name: "Tú eres". */
  label: string
  /** A desktop: the full name, or the sentence that stands for it. */
  name: string
  /** A desktop: the filled pill beside the name ("Volver a ti", "Decir quién soy"). */
  action?: string
  /** A phone: the strip under the line, while the tree is seen as somebody else. */
  strip?: { text: string; action: string }
}

/** How many wait: the number that is seen and the words that are read ("3", "3 nuevos"). */
export interface TopLineNews {
  count: string
  label: string
}

const CHIP =
  'ring-inside flex min-h-13 shrink-0 cursor-pointer items-center gap-2 rounded-full ' +
  'py-1 pr-4 pl-1 text-ink-1 transition-colors hover:bg-surface-2 desktop:hidden ' +
  // Large text: the room beside the round search, and edges that do not grow with the words.
  '@max-words:min-h-[52px] @max-words:max-w-none @max-words:min-w-0 @max-words:shrink ' +
  '@max-words:gap-[8px] @max-words:py-[4px] @max-words:pr-[16px] @max-words:pl-[4px]'
/** Its share of the row, and beside it the room of the count, which takes none from the words. */
const CHIP_WIDTH = { alone: ' max-w-[45%]', counted: ' max-w-[calc(45%+2rem)]' }
/** One line while it fits in the row at all: it goes under the name before its words break. */
const PILL =
  'type-label inline-flex min-h-11 max-w-full shrink-0 cursor-pointer items-center ' +
  'justify-center rounded-full py-1 pl-4 text-center transition-colors'

/**
 * Who looks and the search, on every page.
 *
 * - A phone: a chip (a face of 44px, one or two short lines) that leads to the page about
 *   whoever looks, and the search as a pill that takes the rest. While the tree is seen as
 *   somebody else, a strip under the line says so and has the way back.
 * - A desktop: the search at the left (`rtTopLineSearch`, an `rt-search-box`), 460px wide
 *   where the rail is wide; at the right the face, a caption over the name, the way back when there is
 *   one, and the pill that leads to the page about whoever looks. A line under
 *   1088px (`--container-top-line`) says what a phone says ("Buscar", "Solo miras"),
 *   so that it all stays in one row; the key is not shown. Who
 *   looks takes the room it needs first (the search gives up to 140px of its own), then its
 *   words wrap, then its pills go under them; nothing is cut.
 *
 * Large text on a phone (a row under `--container-words`, 15 times the size of the text) leaves no room for two
 * words side by side. The search is then its magnifier in a circle, the chip says its first
 * line alone, and the strip only its way back: what is not seen is still read aloud.
 *
 * Who looks is in the page at both sizes, and one of the two is not displayed. The search is
 * a link on a phone, to the page that searches, and a field on a desktop: `/` follows the one
 * and goes to the other, from anywhere but a field. The page that searches has its own
 * (`searching`). The chip and the pill are
 * washed while their page is open, and say so (`aria-current`).
 */
@Component({
  selector: 'rt-top-line',
  imports: [
    RouterLink,
    RouterLinkActive,
    RtFaceComponent,
    RtIconCircleComponent,
    RtIconComponent,
    RtStatePillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '@container flex min-w-0 flex-col' },
  template: `
    <div
      class="flex min-h-(--top-line) min-w-0 items-center gap-2 py-2 max-desktop:@max-words:gap-[8px] max-desktop:@max-words:py-[8px] desktop:min-h-(--top-line-desktop) desktop:flex-wrap"
      [class]="news() === null ? 'desktop:gap-x-4' : 'desktop:gap-x-3'"
    >
      <a
        #chip="routerLinkActive"
        data-testid="topLine.you"
        data-tour="you"
        [class]="chipLook() + (chip.isActive ? ' bg-accent-soft' : '')"
        [routerLink]="youLink()"
        routerLinkActive
        ariaCurrentWhenActive="page"
      >
        @if (who().face; as face) {
          <rt-face size="small" [face]="face" />
        } @else {
          <rt-icon-circle [name]="who().icon ?? 'user'" />
        }
        <span class="flex min-w-0 flex-col">
          <span class="type-label font-bold wrap-break-word">{{ who().short }}</span>&ngsp;
          @if (who().shortDetail; as detail) {
            <span class="type-caption wrap-break-word text-ink-2 @max-words:sr-only">{{
              detail
            }}</span>
          }
        </span>
        @if (news(); as news) {
          <rt-state-pill tone="count" [text]="news.count" [label]="news.label" />
        }
      </a>
      @if (!desktop()) {
        <a
          #search
          data-testid="topLine.search"
          data-tour="search"
          class="type-body ring-inside flex min-h-13 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-full border border-hairline-strong bg-surface-1 px-4 py-1 text-ink-2 transition-colors hover:border-accent @max-words:ml-auto @max-words:min-h-[52px] @max-words:w-[52px] @max-words:py-0 @max-words:flex-none @max-words:justify-center @max-words:px-0"
          [routerLink]="searchLink()"
        >
          <rt-icon class="text-accent" name="search" />
          <span class="min-w-0 flex-1 wrap-anywhere @max-words:sr-only">{{ searchShort() }}</span>
        </a>
      } @else if (!searching()) {
        <div
          #box
          data-testid="topLine.search"
          data-tour="search"
          class="min-w-60 flex-1 basis-60 max-w-115 wide:min-w-80 wide:basis-80"
        >
          <ng-content select="[rtTopLineSearch]" />
        </div>
      }
      <!-- It takes the room it needs before the search grows to its 460px, and no more
           than it needs. Short of room, its words wrap, then its pills go under them, and
           with a text so large that nothing fits beside the search it is a row of its own. -->
      <div
        class="ml-auto flex max-w-max flex-[99_1_0%] flex-wrap items-center justify-end gap-y-1 max-desktop:hidden"
        [class]="news() === null ? 'gap-x-3' : 'gap-x-2'"
        data-testid="topLine.who"
      >
        <!-- Its room in the row before the pills go under it: 240px, or less when it needs less. -->
        <div class="flex max-w-max min-w-0 flex-[1_1_15rem] items-center justify-end gap-3">
          @if (who().face; as face) {
            <rt-face size="small" [face]="face" />
          } @else {
            <rt-icon-circle [name]="who().icon ?? 'user'" />
          }
          <!-- Where the line is short of room, the words of the chip: the whole is still read aloud. -->
          <p class="flex min-w-0 flex-col @top-line:hidden" aria-hidden="true" data-part="short">
            <span class="type-label font-bold wrap-break-word text-ink-1">{{ who().short }}</span>
            @if (who().shortDetail; as detail) {
              <span class="type-caption wrap-break-word text-ink-2">{{ detail }}</span>
            }
          </p>
          <p class="flex min-w-0 flex-col @max-top-line:sr-only">
            <span class="type-caption wrap-anywhere text-ink-2">{{ who().label }}</span>&ngsp;
            <span class="type-name-row line-clamp-2 wrap-anywhere text-ink-1">{{
              who().name
            }}</span>
          </p>
        </div>
        @if (who().action; as action) {
          <button
            type="button"
            data-testid="topLine.act"
            [class]="
              pill +
              ' pr-4 bg-accent-fill font-bold text-on-accent hover:bg-accent-fill-hover active:bg-accent-fill-pressed'
            "
            (click)="act.emit()"
          >
            {{ action }}
          </button>
        }
        <a
          #settings="routerLinkActive"
          data-testid="topLine.settings"
          data-tour="you"
          [class]="
            pill +
            (news() === null ? ' gap-2 pr-4' : ' gap-1.5 pr-2.5') +
            ' border border-hairline-strong text-accent hover:border-accent hover:text-accent-hover ' +
            (settings.isActive ? 'bg-accent-soft' : 'bg-surface-0 hover:bg-accent-soft')
          "
          [routerLink]="youLink()"
          routerLinkActive
          ariaCurrentWhenActive="page"
        >
          <!-- The count takes the place of the icon, and the line stands closer: the search beside it keeps its words. -->
          @if (news() === null) {
            <rt-icon name="user" />
          }
          {{ youLabel() }}
          @if (news(); as news) {
            <rt-state-pill tone="count" [text]="news.count" [label]="news.label" />
          }
        </a>
      </div>
    </div>
    @if (who().strip; as strip) {
      <div
        class="mb-2 flex min-h-12 items-center justify-between gap-3 rounded-md bg-accent-soft pr-2 pl-4 @max-words:mb-[8px] @max-words:min-h-[48px] @max-words:justify-center @max-words:px-[8px] desktop:hidden"
        data-testid="topLine.strip"
      >
        <p class="type-caption min-w-0 wrap-anywhere text-ink-1 @max-words:sr-only">
          {{ strip.text }}
        </p>
        <button
          type="button"
          data-testid="topLine.back"
          class="type-label ring-inside min-h-12 shrink-0 @max-words:min-h-[48px] cursor-pointer rounded-full px-3 text-accent hover:text-accent-hover active:text-accent-pressed"
          (click)="act.emit()"
        >
          {{ strip.action }}
        </button>
      </div>
    }
  `,
})
export class RtTopLineComponent {
  readonly who = input.required<TopLineWho>()
  /** The page about whoever looks: "Tú y este árbol". */
  readonly youLink = input.required<string>()
  /** What the pill of a desktop that leads there says: "Tú y ajustes". */
  readonly youLabel = input.required<string>()
  /** What waits for whoever keeps the tree, at the end of both ways to their page. */
  readonly news = input<TopLineNews | null>(null)
  /** The page that searches. */
  readonly searchLink = input.required<string>()
  /** What it says on a phone, in one line beside the chip: "Buscar". */
  readonly searchShort = input.required<string>()
  /** The page on screen is the one that searches: a desktop has no second field over it. */
  readonly searching = input(false)
  /** The way back, or the way to say who looks: the pill of a desktop and the strip of a phone. */
  readonly act = output<void>()

  protected readonly chipLook = computed(
    () => CHIP + (this.news() === null ? CHIP_WIDTH.alone : CHIP_WIDTH.counted)
  )
  protected readonly pill = PILL
  protected readonly desktop = isDesktopWide()
  private readonly search = viewChild<ElementRef<HTMLElement>>('search')
  private readonly box = viewChild<ElementRef<HTMLElement>>('box')

  constructor() {
    onSlashKey(() => {
      this.search()?.nativeElement.click()
      this.box()?.nativeElement.querySelector('input')?.focus()
    })
  }
}
