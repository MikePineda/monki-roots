import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core'
import { RtButtonComponent } from '../button/button.component'
import { RtModalCoverDirective } from '../cover/modal-cover.directive'
import { tourPiece } from './tour-piece'
import { EDGE, placeTour, type TourPlace } from './tour-place'

/** How long the card waits where it is for a piece on another page, before it goes to the middle. */
const PATIENCE_MS = 500

/** One step: what it says, and the name of what it points at (`data-tour`). */
export interface TourStepWords {
  heading: string
  /** Two or three, short. */
  sentences: readonly string[]
  piece: string
  /** The corners of the piece: `pill` for one that is round. A card without it. */
  corners?: 'card' | 'pill'
  /** Its content reaches its edge: the ring keeps clear of it. */
  loose?: boolean
}

/** Each `…Key` names its key too, for a desktop. */
export interface TourLabels {
  /** "Paso 2 de 5". */
  count: string
  skip: string
  skipKey: string
  back: string
  backKey: string
  next: string
  nextKey: string
  /** What the last button says in place of `next`. */
  done: string
}

/** Between the ring and a `loose` piece. */
const AIR = 6

const NOWHERE: TourPlace = { lit: null, card: { left: 0, top: 0, height: 0 } }

let created = 0

/**
 * The tour: the page goes under the veil and one piece of it stays lit, with a card beside it
 * that says what it is. The page cannot be reached meanwhile (`rtModalCover`): only the
 * buttons of the card, the arrows and Escape do something, and a press on the veil does not,
 * so that nobody loses the tour by touching what is lit.
 *
 * It looks for its piece in every frame while it is shown. That is what makes it right in a
 * page that is still loading, in a phone that is turned and with a text that grows: a piece
 * that is not there has no hole, and one that comes later gets it. A piece out of the window
 * is brought in sight once for each step. The title of each step takes the focus, described
 * by the count and the text, which is how a screen reader says all three.
 */
@Component({
  selector: 'rt-tour',
  imports: [RtButtonComponent, RtModalCoverDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      rtModalCover
      data-testid="tour"
      tabindex="-1"
      class="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent backdrop:bg-transparent"
      [shown]="shown()"
      [attr.aria-labelledby]="titleId"
      (dismissed)="skip.emit()"
      (keydown)="onKey($event)"
    >
      @if (shown() && step(); as step) {
        <div
          #veil
          data-part="veil"
          (mousedown)="$event.preventDefault()"
          class="absolute inset-0 overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] transition-colors duration-(--motion-base)"
          [class.bg-scrim]="place().lit === null"
        >
          @if (place().lit; as lit) {
            <!-- The veil is the shadow of the hole; the outline is the ring where a device takes the shadows away. -->
            <div
              data-part="lit"
              class="absolute shadow-[0_0_0_3px_var(--accent),0_0_0_5px_var(--surface-0),0_0_0_9999px_var(--scrim)] outline-3 outline-transparent transition-[left,top,width,height] duration-(--motion-base) ease-out"
              [class]="step.corners === 'pill' ? 'rounded-full' : 'rounded-lg'"
              [style.left.px]="lit.left"
              [style.top.px]="lit.top"
              [style.width.px]="lit.width"
              [style.height.px]="lit.height"
            ></div>
          }
        </div>
        <div
          #card
          data-testid="tour.card"
          class="@container absolute flex w-[min(358px,100vw-24px)] flex-col rounded-lg border border-hairline-strong bg-surface-0 text-ink-1 desktop:w-110"
          [style.left.px]="place().card.left"
          [style.top.px]="place().card.top"
          [style.max-height.px]="place().card.height"
        >
          <div
            class="flex shrink-0 flex-wrap items-center gap-x-3 pt-2 pr-2 pl-5 @max-words:pt-[4px] @max-words:pr-[4px] @max-words:pl-[16px]"
          >
            <span class="flex items-center gap-1.5 @max-words:hidden" aria-hidden="true">
              @for (one of steps(); track $index) {
                <span
                  data-part="dot"
                  [class]="
                    'h-2 rounded-full ' +
                    ($index === at() ? 'w-5 ' : 'w-2 ') +
                    ($index <= at() ? 'bg-ink-1' : 'bg-hairline-strong')
                  "
                ></span>
              }
            </span>
            <p class="type-caption flex-1 whitespace-nowrap text-ink-2" [id]="countId">
              {{ labels().count }}
            </p>
            <button
              rt-button
              type="button"
              variant="text"
              data-testid="tour.skip"
              (click)="skip.emit()"
            >
              <span class="desktop:hidden">{{ labels().skip }}</span>
              <span class="max-desktop:hidden">{{ labels().skipKey }}</span>
            </button>
          </div>
          <div
            #words
            class="min-h-0 overflow-y-auto px-5 pt-1 @max-words:px-[16px]"
            [attr.tabindex]="scrolls() ? 0 : null"
            [attr.role]="scrolls() ? 'group' : null"
            [attr.aria-labelledby]="scrolls() ? titleId : null"
          >
            <!-- A title of its own for each step, so that the focus on it is said again. -->
            @for (one of steps(); track $index) {
              @if ($index === at()) {
                <h2
                  tabindex="-1"
                  class="type-title wrap-break-word outline-none @max-words:type-name"
                  [id]="titleId"
                  [attr.aria-describedby]="countId + ' ' + textId"
                >
                  {{ one.heading }}
                </h2>
              }
            }
            <div class="type-year mt-2 flex flex-col gap-2" [id]="textId">
              @for (sentence of step.sentences; track $index) {
                <p class="wrap-break-word">{{ sentence }}</p>
              }
            </div>
          </div>
          <div
            class="flex shrink-0 flex-wrap items-center justify-end gap-2 p-5 pt-4 @max-words:p-[12px] @max-words:*:flex-1"
          >
            @if (at() > 0) {
              <button
                rt-button
                type="button"
                variant="step"
                data-testid="tour.back"
                (click)="at.set(at() - 1)"
              >
                <span class="desktop:hidden">{{ labels().back }}</span>
                <span class="max-desktop:hidden">{{ labels().backKey }}</span>
              </button>
            }
            <button
              rt-button
              type="button"
              variant="primary"
              data-testid="tour.next"
              (click)="goOn()"
            >
              @if (isLast()) {
                {{ labels().done }}
              } @else {
                <span class="desktop:hidden">{{ labels().next }}</span>
                <span class="max-desktop:hidden">{{ labels().nextKey }}</span>
              }
            </button>
          </div>
        </div>
      }
    </dialog>
  `,
})
export class RtTourComponent {
  readonly shown = input.required<boolean>()
  readonly steps = input.required<readonly TourStepWords[]>()
  /** The step on screen, from 0. Whoever owns it may answer otherwise. */
  readonly at = model.required<number>()
  readonly labels = input.required<TourLabels>()

  /** "Saltar", Escape or the back gesture. */
  readonly skip = output<void>()
  /** The button of the last step. */
  readonly done = output<void>()

  protected readonly step = computed(() => this.steps().at(this.at()))
  protected readonly isLast = computed(() => this.at() >= this.steps().length - 1)
  protected readonly place = signal<TourPlace>(NOWHERE)
  /** The window leaves the card less than it needs: its words scroll, its buttons do not. */
  protected readonly scrolls = signal(false)

  private readonly number = ++created
  protected readonly titleId = `rt-tour-title-${this.number}`
  protected readonly countId = `rt-tour-count-${this.number}`
  protected readonly textId = `rt-tour-text-${this.number}`

  private readonly document = inject(DOCUMENT)
  private readonly veil = viewChild<ElementRef<HTMLElement>>('veil')
  private readonly card = viewChild<ElementRef<HTMLElement>>('card')
  private readonly words = viewChild<ElementRef<HTMLElement>>('words')
  /** The step that is looked for, and since when. */
  private sought: { piece: string; since: number } | undefined
  /** What was brought in sight already, and in how large a window. */
  private brought: string | undefined

  constructor() {
    effect((onCleanup) => {
      const view = this.document.defaultView
      if (!this.shown() || !view) {
        this.brought = this.sought = undefined
        this.place.set(NOWHERE)
        return
      }
      let frame = 0
      const follow = () => {
        this.measure()
        frame = view.requestAnimationFrame(follow)
      }
      frame = view.requestAnimationFrame(follow)
      onCleanup(() => view.cancelAnimationFrame(frame))
    })
    // The first step is placed before it is painted, and its title gets the focus from the cover.
    let last: TourStepWords | undefined
    afterRenderEffect(() => {
      const step = this.shown() ? this.step() : undefined
      if (step === undefined) {
        last = undefined
        return
      }
      this.measure()
      if (last !== undefined && last.heading !== step.heading) {
        this.document.getElementById(this.titleId)?.focus({ preventScroll: true })
        const words = this.words()?.nativeElement
        if (words) words.scrollTop = 0
      }
      last = step
    })
  }

  protected goOn(): void {
    if (this.isLast()) this.done.emit()
    else this.at.set(this.at() + 1)
  }

  /** The last step is left with its button: one arrow too many does not end the tour. */
  protected onKey(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const to = this.at() + ({ ArrowLeft: -1, ArrowRight: 1 }[event.key] ?? 0)
    if (to === this.at() || to < 0 || to >= this.steps().length) return
    event.preventDefault()
    this.at.set(to)
  }

  private measure(): void {
    const [veil, card, words] = [this.veil(), this.card(), this.words()].map(
      (one) => one?.nativeElement
    )
    const step = this.step()
    if (!veil || !card || !words || !step) return
    const view = veil.getBoundingClientRect()
    const padding = getComputedStyle(veil)
    const space = {
      view: {
        ...{ width: view.width, height: view.height },
        // Its padding does nothing else than say how much of it is under a notch.
        ...{ safeTop: parseFloat(padding.paddingTop) || 0 },
        safeFoot: parseFloat(padding.paddingBottom) || 0,
      },
      card: {
        width: card.offsetWidth,
        height: card.offsetHeight - words.clientHeight + words.scrollHeight,
      },
    }
    const piece = tourPiece(this.document, step.piece)
    // Only the page itself goes under the bars of the frame; the bars are over it.
    const clear = piece?.closest('main') ? this.bars() : { top: 0, foot: 0 }
    const placed = () => placeTour({ ...space, clear, piece: piece && boxOf(piece, step.loose) })
    let place = placed()
    if (this.sought?.piece !== step.piece) {
      this.sought = { piece: step.piece, since: performance.now() }
    }
    const isPatient = performance.now() - this.sought.since < PATIENCE_MS
    const before = this.place().card
    if (piece === null && isPatient && before.height > 0) {
      const { left, top } = before
      const lowest = view.height - EDGE - space.card.height
      place = {
        lit: null,
        card: { ...place.card, left, top: Math.max(EDGE, Math.min(top, lowest)) },
      }
    }
    // Again when the window, or the text in the card, has another size.
    const seen = `${step.piece} ${view.width} ${view.height} ${space.card.height}`
    if (piece && this.brought !== seen) {
      this.brought = seen
      if (piece.closest('main') && !isWhole(place, boxOf(piece))) {
        piece.scrollIntoView({ block: 'start', behavior: 'instant' })
        place = placed()
      }
    }
    if (JSON.stringify(place) !== JSON.stringify(this.place())) this.place.set(place)
    this.scrolls.set(place.card.height < space.card.height)
  }

  /** How much of the window the frame keeps for its top line and its bar (`rt-app-frame`). */
  private bars(): { top: number; foot: number } {
    const style = this.document.documentElement.style
    const size = (name: string) => parseFloat(style.getPropertyValue(name)) || 0
    return { top: size('--frame-top'), foot: size('--frame-foot') }
  }
}

function boxOf(element: HTMLElement, isLoose = false) {
  const { left, top, width, height } = element.getBoundingClientRect()
  const air = isLoose ? AIR : 0
  return { left: left - air, top: top - air, width: width + 2 * air, height: height + 2 * air }
}

function isWhole({ lit }: TourPlace, piece: { width: number; height: number }): boolean {
  return lit !== null && lit.width >= piece.width - 12 && lit.height >= piece.height - 12
}
