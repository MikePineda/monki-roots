import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core'
import { RouterLink, RouterLinkActive } from '@angular/router'
import type { Face } from '../face/face'
import { RtFaceComponent } from '../face/face.component'
import type { IconName } from '../icon/icon-names'
import { RtIconCircleComponent } from '../icon/icon-circle.component'
import { RtIconComponent } from '../icon/icon.component'

/**
 * Who looks at the tree, in the words of each size of screen. The four who can look
 * (somebody of the tree, somebody the tree does not have, anybody who sees it as another
 * person, whoever only looks) differ in these words and in nothing else.
 */
export interface TopLineWho {
  /** The face of a person. Without one, `icon` stands in a circle of the warm wash. */
  face?: Face | null
  icon?: IconName
  /** The chip of a phone: "Tú", "Como Krellia", "Solo miras". */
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

/** Whatever takes typing keeps its keys. */
const TYPING = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]'

const CHIP =
  'ring-inside flex min-h-13 max-w-[45%] shrink-0 cursor-pointer items-center gap-2 rounded-full ' +
  'py-1 pr-4 pl-1 text-ink-1 transition-colors hover:bg-surface-2 desktop:hidden ' +
  // Large text: the room beside the round search, and edges that do not grow with the words.
  '@max-words:min-h-[52px] @max-words:max-w-none @max-words:min-w-0 @max-words:shrink ' +
  '@max-words:gap-[8px] @max-words:py-[4px] @max-words:pr-[16px] @max-words:pl-[4px]'
/** One line while it fits in the row at all: it goes under the name before its words break. */
const PILL =
  'type-label inline-flex min-h-11 max-w-full shrink-0 cursor-pointer items-center ' +
  'justify-center gap-2 rounded-full px-4 py-1 text-center transition-colors'

/**
 * Who looks and the search, on every page.
 *
 * - A phone: a chip (a face of 44px, one or two short lines) that leads to the page about
 *   whoever looks, and the search as a pill that takes the rest. While the tree is seen as
 *   somebody else, a strip under the line says so and has the way back.
 * - A desktop: the search at the left, 460px wide where the rail is wide, with the key that
 *   goes to it; at the right the face, a caption over the name, the way back when there is
 *   one, and the pill that leads to the page about whoever looks. Beside the narrow rail the
 *   search keeps 240px at least, its words take two lines and the key is not shown. Who
 *   looks takes the room it needs first (the search gives up to 140px of its own), then its
 *   words wrap, then its pills go under them; nothing is cut.
 *
 * Large text on a phone (a row under `--container-words`, 15 times the size of the text) leaves no room for two
 * words side by side. The search is then its magnifier in a circle, the chip says its first
 * line alone, and the strip only its way back: what is not seen is still read aloud.
 *
 * Both are in the page and one of them is not displayed. The search is a link to the page
 * that searches, and `/` follows it from anywhere but a field. The chip and the pill are
 * washed while their page is open, and say so (`aria-current`).
 */
@Component({
  selector: 'rt-top-line',
  imports: [RouterLink, RouterLinkActive, RtFaceComponent, RtIconCircleComponent, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '@container flex min-w-0 flex-col' },
  template: `
    <div
      class="flex min-h-(--top-line) min-w-0 items-center gap-2 py-2 max-desktop:@max-words:gap-[8px] max-desktop:@max-words:py-[8px] desktop:min-h-(--top-line-desktop) desktop:flex-wrap desktop:gap-x-4"
    >
      <a
        #chip="routerLinkActive"
        data-testid="topLine.you"
        [class]="chipLook + (chip.isActive ? ' bg-accent-soft' : '')"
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
          <span class="type-label font-bold wrap-break-word hyphens-auto">{{
            who().short
          }}</span>&ngsp;
          @if (who().shortDetail; as detail) {
            <span class="type-caption wrap-break-word text-ink-2 @max-words:sr-only">{{
              detail
            }}</span>
          }
        </span>
      </a>
      <a
        #search
        data-testid="topLine.search"
        class="type-body ring-inside flex min-h-13 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-full border border-hairline-strong bg-surface-1 px-4 py-1 text-ink-2 transition-colors hover:border-accent max-desktop:@max-words:ml-auto max-desktop:@max-words:min-h-[52px] max-desktop:@max-words:w-[52px] max-desktop:@max-words:py-0 max-desktop:@max-words:flex-none max-desktop:@max-words:justify-center max-desktop:@max-words:px-0 desktop:min-h-11.5 desktop:max-w-115 desktop:min-w-60 desktop:basis-60 wide:min-w-80 wide:basis-80"
        [routerLink]="searchLink()"
      >
        <rt-icon class="text-accent" name="search" />
        <span class="min-w-0 flex-1 wrap-anywhere @max-words:sr-only desktop:hidden">{{
          searchShort()
        }}</span>
        <span class="type-caption min-w-0 flex-1 wrap-anywhere max-desktop:hidden">{{
          searchLabel()
        }}</span>
        @if (keyLabel(); as keyLabel) {
          <span class="type-caption flex shrink-0 items-center gap-2 max-wide:hidden">
            {{ keyLabel }}
            <kbd class="type-caption rounded-sm border border-hairline-strong px-2 text-ink-1"
              >/</kbd
            >
          </span>
        }
      </a>
      <!-- It takes the room it needs before the search grows to its 460px, and no more
           than it needs. Short of room, its words wrap, then its pills go under them, and
           with a text so large that nothing fits beside the search it is a row of its own. -->
      <div
        class="ml-auto flex max-w-max flex-[99_1_0%] flex-wrap items-center justify-end gap-x-3 gap-y-1 max-desktop:hidden"
        data-testid="topLine.who"
      >
        <!-- Its room in the row before the pills go under it: 240px, or less when it needs less. -->
        <div class="flex max-w-max min-w-0 flex-[1_1_15rem] items-center justify-end gap-3">
          @if (who().face; as face) {
            <rt-face size="small" [face]="face" />
          } @else {
            <rt-icon-circle [name]="who().icon ?? 'user'" />
          }
          <p class="flex min-w-0 flex-col">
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
              ' bg-accent-fill font-bold text-on-accent hover:bg-accent-fill-hover active:bg-accent-fill-pressed'
            "
            (click)="act.emit()"
          >
            {{ action }}
          </button>
        }
        <a
          #settings="routerLinkActive"
          data-testid="topLine.settings"
          [class]="
            pill +
            ' border border-hairline-strong text-accent hover:border-accent hover:text-accent-hover ' +
            (settings.isActive ? 'bg-accent-soft' : 'bg-surface-0 hover:bg-accent-soft')
          "
          [routerLink]="youLink()"
          routerLinkActive
          ariaCurrentWhenActive="page"
        >
          <rt-icon name="user" />
          {{ youLabel() }}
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
  /** The page that searches. */
  readonly searchLink = input.required<string>()
  /** What the search says on a desktop: "Buscar a alguien por nombre o apellido". */
  readonly searchLabel = input.required<string>()
  /** What it says on a phone, in one line beside the chip: "Buscar". */
  readonly searchShort = input.required<string>()
  /** The word before the key that goes to the search: "tecla". Without it no key is shown. */
  readonly keyLabel = input<string>()
  /** The way back, or the way to say who looks: the pill of a desktop and the strip of a phone. */
  readonly act = output<void>()

  protected readonly chipLook = CHIP
  protected readonly pill = PILL
  private readonly search = viewChild.required<ElementRef<HTMLElement>>('search')

  constructor() {
    const document = inject(DOCUMENT)
    const onKey = (event: KeyboardEvent) => this.goToSearch(event)
    document.addEventListener('keydown', onKey)
    inject(DestroyRef).onDestroy(() => document.removeEventListener('keydown', onKey))
  }

  /** `/` from anywhere but a field, with no other key held. */
  private goToSearch(event: KeyboardEvent): void {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.defaultPrevented || (event.target as Element | null)?.closest?.(TYPING)) return
    event.preventDefault()
    this.search().nativeElement.click()
  }
}
