import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import { isDesktopWide } from '../breakpoint/desktop-width'
import { STAGE_CONTROL, WHOLE_STAGE } from '../stage-frame/stage-control'
import { RtStageControlsComponent, type StageAction } from '../stage-frame/stage-controls.component'
import { RtStageFrameComponent } from '../stage-frame/stage-frame.component'
import { RtStageToggleComponent } from '../stage-frame/stage-toggle.component'
import { RtTreeCardComponent } from './family-tree-card.component'
import { treeLayout, type TreeBox, type TreeLayout, type TreeSpot } from './family-tree-layout'
import type { TreeDrawing, TreeMark, TreeMarkAction } from './family-tree-marks'
import { anchoredWindow, anchorOf, edgesNear, placesNear } from './family-tree-growth'
import { frameFrom, frameOfLine, isRoomyStage, openingFrame } from './family-tree-frame'
import {
  boxAround,
  isPressable,
  nearestPerson,
  placed,
  personsInView,
  treeSight,
  type PlacedMark,
  type TreeSight,
} from './family-tree-sight'
import { rulerMarks } from './family-tree-ruler'
import { TreeSlots } from './family-tree-slots'
import { treeTrail, type TreeTrailStep } from './family-tree-trail'
import { otherPlace, stepOnTree, type TreeStep } from './family-tree-walk'
import {
  approached,
  centredOn,
  isReadable,
  keptIn,
  moved,
  namingZoom,
  showing,
  wholeWindow,
  zoomedAround,
  zoomLimits,
  type TreePoint,
  type TreeStage,
  type TreeWindow,
} from './family-tree-window'

const ZOOM_STEP = 2
/** Pixels a finger may tremble during a tap. */
const TREMOR = 8
/** How far from a small mark a finger still means it. */
const REACH = 22
/** Longer than any glide, for a browser that never says that it ended. */
const GLIDE_ENDS = 600
/** Coming nearer to somebody, or going away. */
const APPROACH_MS = 420
/** Over the whole screen the controls are over the drawing: a row of them, with its margins. */
const CONTROLS = { from: 8, tall: 52 }
/** A whole screen narrower than this has its controls in rows of their own, also at the foot. */
const NARROW = 640
/** Before it is measured, what is at the foot of the whole screen. */
const FOOT = { width: 250, height: 57 }
/** The controls of a desktop are on the drawing, so far from its edges. */
const PILLS = { from: 12, under: 8 }
/** What stands over the foot of the drawing takes nothing from it below this height. */
const LEAST_FREE = 200
/** From this size of text on the way back does not fit in one line of a phone. */
const TRAIL_WRAPS = 1.25
/** The line that says how far up the family goes, and the way back, over the top. */
const OVER = { higher: 38, trail: 50 }
/** From this generation on it is easy to lose sight of where one came from. */
const TRAIL_FROM = 3
/** Nothing opens while the drawing moves: it has to be still for this long. */
const REST_MS = 160
/** How long somebody whom a reference led to is marked. */
const FOUND_MS = 4000
/** Drawn beyond each edge, as a part of the stage, and how often that is looked at again. */
const SPARE = 0.5

const STEPS: Record<string, TreeStep | undefined> = {
  ArrowUp: 'father',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

/** From gutter to gutter on a phone; on a desktop it takes the room that its page leaves. */
const IN_THE_PAGE = 'relative flex min-w-0 flex-col desktop:flex-1'

/**
 * What the window leaves once the frame of the app has its top line and its navigation
 * (`--frame-top`, `--frame-foot`, which hold the safe areas) and the page its head, its tabs,
 * the row under the drawing and what it says of the tree: on a phone all of that is one
 * screen. Outside the frame it leaves the room it always left.
 */
const IN_THE_PAGE_HEIGHT =
  // One word: a class cut in two is none to whoever collects the classes.
  'h-[calc(100dvh-var(--frame-top,calc(1rem+env(safe-area-inset-top)))-var(--frame-foot,env(safe-area-inset-bottom))-20rem)] ' +
  'min-h-72 rounded-md desktop:h-auto desktop:min-h-96 desktop:flex-1 desktop:rounded-lg'

let created = 0

/** Somebody stopped moving over the drawing: what may open there, and what may not fold. */
export interface TreeRest {
  /** Notes of what is not drawn, the nearest first. */
  open: string[]
  /** Places in sight or near it. */
  near: string[]
  /** Somebody asked for it, and did not only pass by. */
  isAsked: boolean
}

/** What was pressed, so that the next drawing starts from where it was. */
interface Pressed {
  mark: TreeMark
  /** Where the foot of the mark was on the stage; for a `more`, of the person under it. */
  id: string
  at: TreePoint
  window: TreeWindow
}

/**
 * A family tree as it is drawn by hand: whoever is in focus, the ancestors above, partners
 * beside and children below, faces joined by thin lines with right angles. It is as wide and as tall as the
 * family: one finger moves it and two enlarge it. From afar everybody is a dot; nearer they
 * have a face, then a given name, then the whole name and the years.
 *
 * Its buttons are pills on it on a desktop and round ones over the whole screen
 * (`rt-stage-controls`). In the page of a phone it has one row under it, with what the page
 * gives it (the stepper) and the whole screen; the page puts the rest behind "Más opciones"
 * and calls `zoomIn`, `zoomOut`, `showWhole`, `showFocus` and `openHigher`.
 *
 * It grows as one moves: when it is still it says which notes of what is not drawn are near
 * (`rest`), and what comes back with a new `growth` leaves the card under the finger, or the
 * one in the middle, where it is. The first view, all of it and the way back to the focus are
 * views of what there is, so nothing opens in them until somebody moves.
 *
 * It mounts what is in sight and a margin, so portraits are asked for only there, and what
 * leaves it is used again for what comes. Who is too small for a frame is a point of a path
 * and no element: a tap there comes nearer. It says
 * what was pressed (`choose`) and draws what it is given: when the next drawing has that
 * person in focus, it glides there from where the card was.
 */
@Component({
  selector: 'rt-family-tree',
  imports: [RtStageControlsComponent, RtStageToggleComponent, RtTreeCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'shell()',
    '[attr.data-window]': 'place()',
    '[attr.data-moving]': 'gliding() || approaching() || null',
    '[attr.data-growing]': 'resting() || busy() || null',
  },
  template: `
    <div
      #stage
      data-tree-stage
      role="application"
      [class]="
        'relative w-full cursor-grab touch-none overflow-hidden bg-surface-1 select-none ' +
        (isWholeScreen() ? 'h-full' : inThePage)
      "
      [attr.aria-label]="label()"
      [attr.aria-describedby]="keysId"
      (keydown)="press($event)"
      (click)="tap($event)"
      (wheel)="wheel($event)"
      (pointerdown)="touch($event)"
      (pointermove)="drag($event)"
      (pointerup)="release($event)"
      (pointercancel)="release($event)"
      (scroll)="unscroll()"
    >
      <span #probe aria-hidden="true" class="invisible absolute w-[1rem]"></span>
      <span
        #notch
        aria-hidden="true"
        class="invisible absolute pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
      ></span>
      <div
        #layer
        [class]="
          'absolute top-0 left-0 size-0 ' +
          (gliding() ? 'transition-transform duration-(--motion-glide)' : '')
        "
        [style.transform]="shift()"
        (transitionend)="arrive($event)"
      >
        <svg aria-hidden="true" class="pointer-events-none absolute size-px overflow-visible">
          <path
            class="fill-none stroke-hairline-strong stroke-[1.5]"
            [attr.d]="mounted().lines.descent"
          />
          <path
            class="fill-none stroke-hairline-strong stroke-[1.5]"
            stroke-dasharray="3 4"
            data-line="gap"
            [attr.d]="mounted().lines.gap"
          />
          <path
            class="fill-none stroke-ink-3 stroke-3"
            data-line="couple"
            [attr.d]="mounted().lines.couple"
          />
          <path class="fill-none stroke-surface-1 stroke-1" [attr.d]="mounted().lines.couple" />
          @for (group of mounted().dots; track group.id) {
            <path
              class="fill-none stroke-ink-3"
              stroke-linecap="round"
              data-dots
              [attr.stroke-width]="group.width"
              [attr.d]="group.path"
            />
            @if (group.isHollow) {
              <path
                class="fill-none stroke-surface-1"
                stroke-linecap="round"
                [attr.stroke-width]="group.width - 2"
                [attr.d]="group.path"
              />
            }
          }
        </svg>
        @for (placed of mounted().cards; track placed.slot) {
          <rt-tree-card
            [placed]="placed"
            [text]="text()"
            [isFocus]="placed.mark.id === focusId()"
            [reachable]="placed.mark.id === cursor()"
            [found]="placed.mark.id === found()"
          />
        }
      </div>
      @if (hasMoved()) {
        <div
          aria-hidden="true"
          data-testid="familyTree.ruler"
          [class]="
            'pointer-events-none absolute top-0 left-0 w-0 ' +
            (gliding() ? 'transition-transform duration-(--motion-glide)' : '')
          "
          [style.transform]="rulerShift()"
        >
          @for (one of ruler(); track one.generation) {
            <span
              class="type-caption absolute left-[max(--spacing(1),env(safe-area-inset-left))] -translate-y-1/2 rounded-sm bg-surface-1 px-1 whitespace-nowrap text-ink-2 tabular-nums"
              [attr.data-generation]="one.generation"
              [style.top.px]="one.y"
              >{{ one.text }}</span
            >
          }
        </div>
      }
    </div>
    <p hidden [id]="keysId">{{ keysLabel() }}</p>
    <p class="sr-only" aria-live="polite">{{ news() }}</p>
    <rt-stage-controls
      #controls
      [actions]="actions()"
      [wholeLabel]="wholeScreenLabel()"
      (act)="take($event)"
    />
    <div #footer [class]="foot()">
      <ng-content />
      @if (!isDesktop()) {
        <rt-stage-toggle [inRow]="round" />
      }
    </div>
    <!-- One line lies over the top of the drawing, from edge to edge: a finger that lands on
         it and moves is moving the drawing, as anywhere else on it. -->
    <div
      class="contents"
      (pointerdown)="touch($event)"
      (pointermove)="drag($event)"
      (pointerup)="release($event)"
      (pointercancel)="release($event)"
    >
      @if (trail(); as steps) {
        <div
          role="group"
          data-testid="familyTree.trail"
          [class]="wrapping() + over()"
          [style.padding-top.px]="underPills()"
          [attr.aria-label]="trailLabel()"
        >
          @for (step of steps; track $index; let isLast = $last) {
            @if (isLast) {
              <span
                class="type-label shrink-0 px-2 tabular-nums text-ink-1"
                aria-current="location"
              >
                {{ generationLabel()(step.generation) }}
              </span>
            } @else {
              <button
                type="button"
                class="type-label ring-inside flex h-(--target) min-w-(--target) cursor-pointer items-center truncate px-2 text-accent transition-colors hover:text-accent-hover active:text-accent-pressed"
                [attr.data-step]="step.mark.id"
                (click)="visit(step)"
              >
                <span class="truncate">{{ step.mark.shortNames[0] || step.mark.name }}</span>
              </button>
              <span aria-hidden="true" class="text-ink-3">{{ step.isFar ? '…' : '›' }}</span>
            }
          }
        </div>
      } @else if (note(); as text) {
        <div data-testid="familyTree.note" [class]="over()" [style.padding-top.px]="underPills()">
          <p [class]="pill">{{ text }}</p>
        </div>
      } @else if (higher() > 0) {
        <div data-testid="familyTree.higher" [class]="over()" [style.padding-top.px]="underPills()">
          <p [class]="pill">{{ higherLabel()(higher()) }}</p>
        </div>
      }
    </div>
  `,
})
export class RtFamilyTreeComponent {
  readonly drawing = input.required<TreeDrawing>()
  /** Where it was left, read when a drawing arrives that was not reached by pressing a card. */
  readonly window = input<TreeWindow | null>(null)
  /** What it shows, and where the same is in words. */
  readonly label = input.required<string>()
  readonly keysLabel = input.required<string>()
  /** Of the pills and of the round buttons, in a word or two: "Ver todo". */
  readonly wholeLabel = input.required<string>()
  readonly focusLabel = input.required<string>()
  readonly zoomInLabel = input.required<string>()
  readonly zoomOutLabel = input.required<string>()

  /** "Pantalla completa". */
  readonly wholeScreenLabel = input.required<string>()

  /** Of the way back from somebody far up. */
  readonly trailLabel = input.required<string>()
  /** "Generación 34". */
  readonly generationLabel = input.required<(generation: number) => string>()

  /** Generations known above the focus, drawn or not. */
  readonly known = input(0)
  /** "70 generaciones más arriba". */
  readonly higherLabel = input<(count: number) => string>(String)

  /** Of the button that opens the next generations. */
  readonly growLabel = input.required<string>()
  /** "Gen. 12 · s. XVI", beside each generation, with whoever of it is in view. */
  readonly rulerLabel = input<(generation: number, inView: readonly TreeMark[]) => string>(String)
  /** What is on its way for this drawing. */
  readonly busy = input(false)
  /** Why nothing more opens, in place of how much there is above. */
  readonly note = input<string | null>(null)
  /** Said aloud, for whoever does not see what a button opened. */
  readonly news = input('')

  /** It is still, after somebody moved it. */
  readonly rest = output<TreeRest>()
  /** The way to a place that is not drawn, by its id: it is wanted now. */
  readonly travel = output<string>()
  /** Somebody, or the way to what is not drawn. */
  readonly choose = output<TreeMark>()
  /** Everything but the way to another place of the same person, which it knows. */
  readonly act = output<{ mark: TreeMark; action: TreeMarkAction }>()
  /** Moved or enlarged; `null` when all of it is in sight. */
  readonly windowChange = output<TreeWindow | null>()

  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage')
  private readonly layer = viewChild.required<ElementRef<HTMLElement>>('layer')
  private readonly probe = viewChild.required<ElementRef<HTMLElement>>('probe')
  private readonly notch = viewChild.required<ElementRef<HTMLElement>>('notch')
  private readonly footer = viewChild.required<ElementRef<HTMLElement>>('footer')
  private readonly pillsRow = viewChild.required<unknown, ElementRef<HTMLElement>>('controls', {
    read: ElementRef,
  })
  private readonly injector = inject(Injector)

  private readonly stageFrame = inject(RtStageFrameComponent, { optional: true })
  /** The drawing has the whole screen. */
  protected readonly isWholeScreen = computed(() => this.stageFrame?.isWhole() ?? false)
  protected readonly shell = computed(() => (this.isWholeScreen() ? WHOLE_STAGE : IN_THE_PAGE))
  protected readonly inThePage = IN_THE_PAGE_HEIGHT
  protected readonly isDesktop = isDesktopWide()
  /** Its controls are on the drawing: the page of a desktop, with one row of pills. */
  private readonly hasPills = computed(() => this.isDesktop() && !this.isWholeScreen())
  protected readonly round = STAGE_CONTROL
  protected readonly actions = computed<StageAction[]>(() => {
    const at = (id: string) => ({ id, testId: `familyTree.${id}` })
    return [
      { ...at('zoomIn'), icon: 'plus', label: this.zoomInLabel() },
      { ...at('zoomOut'), icon: 'minus', label: this.zoomOutLabel() },
      { ...at('whole'), icon: 'square-square', label: this.wholeLabel() },
      { ...at('toFocus'), icon: 'target', label: this.focusLabel(), isExtra: true },
      {
        ...{ ...at('grow'), icon: 'arrow-up', label: this.growLabel(), isExtra: true },
        isOff: !this.canGrow(),
      },
    ]
  })
  /** One row under the drawing on a phone, and over its foot everywhere else. */
  protected readonly foot = computed(() =>
    this.isWholeScreen()
      ? 'absolute bottom-0 left-0 z-10 max-w-full bg-surface-1 rounded-tr-md ' +
        'pr-2 pl-[max(--spacing(2),env(safe-area-inset-left))] pt-1 ' +
        'pb-[max(--spacing(1),env(safe-area-inset-bottom))]'
      : this.isDesktop()
        ? 'absolute bottom-0 left-0 z-10 rounded-bl-lg rounded-tr-md bg-surface-1 p-3'
        : 'flex items-center justify-between gap-2 pt-2 empty:hidden'
  )
  /**
   * One line over the top: the way back, or how much there is above. It is as wide as the
   * drawing and has its paper, also behind the controls, so that no face is seen in pieces.
   */
  protected readonly over = computed(
    () =>
      'absolute inset-x-0 top-0 flex touch-none items-center justify-center bg-surface-1 select-none ' +
      (!this.isWholeScreen()
        ? 'min-h-9 rounded-t-md desktop:rounded-t-lg box-content'
        : this.isNarrow()
          ? 'z-5 min-h-9 box-content ' +
            'pt-[calc(max(--spacing(2),env(safe-area-inset-top))+var(--target)+--spacing(1))]'
          : 'z-5 min-h-(--target) box-content pl-72 pr-20 pb-1 lg:pr-72 ' +
            'pt-[max(--spacing(2),env(safe-area-inset-top))]')
  )
  /**
   * The names of the way back give way before it takes a second line, which would lie over
   * whoever is at the end of it. Large text has no room for that: there it wraps.
   */
  protected readonly wrapping = computed(() => (this.text() > TRAIL_WRAPS ? 'flex-wrap ' : ''))
  protected readonly pill =
    'type-caption rounded-full border border-hairline-strong bg-surface-0 px-3 py-0.5 ' +
    'text-center tabular-nums text-ink-2'
  private readonly pillsTall = signal(0)
  /** Where the line over the top begins, under the pills of a desktop. */
  protected readonly underPills = computed(() =>
    this.hasPills() ? PILLS.from + this.pillsTall() + PILLS.under : null
  )
  protected readonly keysId = `rt-family-tree-${++created}`

  private readonly size = signal({ width: 390, height: 560 })
  protected readonly text = signal(1)
  /** `null` while nobody has moved it. */
  private readonly own = signal<TreeWindow | null>(null)
  protected readonly gliding = signal(false)
  protected readonly approaching = signal(false)
  private readonly glideFrom = signal<TreeWindow | null>(null)
  protected readonly cursor = signal('')
  protected readonly found = signal<string | null>(null)

  private readonly fingers = new Map<number, TreePoint>()
  private pressedAt: TreePoint = { x: 0, y: 0 }
  private wasDragged = false
  private pressed: Pressed | null = null
  private last: TreeDrawing | null = null
  private lastLayout: TreeLayout | null = null
  private approach = 0
  /** The view of whole cards that is not the opening, and how to have it on another stage. */
  private framed: { window: TreeWindow; again: () => TreeWindow | null } | null = null
  /** Who stayed in place when it last grew, and the window that this gave. */
  private held: { id: string; window: TreeWindow } | null = null
  /** Whoever it comes nearer to gets the focus of the keyboard at the end. */
  private isCursorDue = false
  /** Somebody moved it since the last view that was composed for them. */
  private isArmed = false
  /** Until it has been still for long enough. */
  protected readonly resting = signal(false)
  private restEnd: ReturnType<typeof setTimeout> | undefined
  /** What to do once the next generations are there. */
  private due: { travel: string } | { climb: true } | { raise: true } | null = null
  /** The last reference that somebody came from or went to. */
  private visited: string | null = null
  private foundEnd: ReturnType<typeof setTimeout> | undefined
  private readonly slots = new TreeSlots()
  private glideEnd: ReturnType<typeof setTimeout> | undefined

  protected readonly focusId = computed(() => this.drawing().ancestors[0].id)
  private readonly isNarrow = computed(() => this.size().width < NARROW)
  /** What is free of controls, with one line over its top of so many pixels. */
  private readonly free = (line: number): TreeStage => {
    const [{ width, height: tall }, text] = [this.size(), this.text()]
    const height = tall - this.covered()
    const pills = this.underPills()
    if (pills !== null) {
      return { width, height, top: pills + line * text, corner: this.footSize() }
    }
    if (!this.isWholeScreen()) return { width, height, top: line * text }
    const [{ top, side, bottom }, foot] = [this.insets(), this.footSize()]
    const under = Math.max(CONTROLS.from, top) + CONTROLS.tall
    if (this.isNarrow()) {
      return { width, height: height - foot.height, top: under + line * text, side }
    }
    return { width, height: height - bottom, top: under, side, corner: foot }
  }
  private readonly insets = signal(
    { top: 0, side: 0, bottom: 0 },
    { equal: (a, b) => a.top === b.top && a.side === b.side && a.bottom === b.bottom }
  )
  private readonly footSize = signal(FOOT, {
    equal: (a, b) => a.width === b.width && a.height === b.height,
  })
  /** By what stands over the foot of the window: the person who was chosen. */
  private readonly covered = signal(0)
  private readonly stageBox = computed(() => this.free(this.known() > 0 ? OVER.higher : 0))
  /** With the way back over it. */
  private readonly farBox = computed(() => this.free(OVER.trail))
  private readonly layout = computed(() => treeLayout(this.drawing(), this.text(), this.isRoomy()))
  private readonly isRoomy = computed(() => isRoomyStage(this.size()))
  private readonly opening = computed(() => openingFrame(this.layout(), this.stageBox()))
  private readonly view = computed(() => this.own() ?? this.opening())
  /** Of the last window alone, so that a finger that moves it works nothing out again. */
  private readonly zoomed = computed(() => this.view().zoom)
  protected readonly shift = computed(() => {
    const { x, y } = this.view()
    return `translate(${Math.round(x)}px, ${Math.round(y)}px)`
  })
  protected readonly place = computed(() => {
    const { x, y, zoom } = this.view()
    return [x, y, zoom].map(Math.round).join(' ')
  })
  /** Changes in steps, so that a finger moves the drawing without mounting at each pixel. */
  private readonly sight = computed<TreeBox>(
    () => {
      const [stage, from] = [this.size(), this.glideFrom()]
      const boxes = [this.view(), ...(from === null ? [] : [from])].map(({ x, y }) => {
        const [across, down] = [stage.width * SPARE, stage.height * SPARE]
        const [column, row] = [Math.floor(-x / across), Math.floor(-y / down)]
        return {
          ...{ left: (column - 1) * across, right: (column + 2) * across + stage.width },
          ...{ top: (row - 1) * down, bottom: (row + 2) * down + stage.height },
        }
      })
      return {
        left: Math.min(...boxes.map(({ left }) => left)),
        right: Math.max(...boxes.map(({ right }) => right)),
        top: Math.min(...boxes.map(({ top }) => top)),
        bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
      }
    },
    {
      equal: (a, b) =>
        a.left === b.left && a.right === b.right && a.top === b.top && a.bottom === b.bottom,
    }
  )
  protected readonly mounted = computed(() => {
    const [layout, zoom] = [this.layout(), this.zoomed()]
    const sight: TreeSight = treeSight(layout, zoom, this.sight())
    // What has the focus stays in the page, also out of sight and as a dot.
    const cursor = layout.byId.get(this.cursor())
    if (cursor && !sight.cards.some(({ mark }) => mark === cursor.mark)) {
      sight.cards.push(placed(layout, cursor, zoom))
    }
    return { ...sight, cards: this.slots.of(sight.cards) }
  })
  protected readonly hasMoved = computed(() => this.own() !== null)
  private readonly generations = computed(() =>
    rulerMarks(this.layout(), this.zoomed(), this.sight())
  )
  /** What is beside each generation says something of whoever of it is in view right now. */
  protected readonly ruler = computed(() => {
    const [mounted, { x, y, zoom }, say] = [this.mounted(), this.view(), this.rulerLabel()]
    const { width, height, top } = this.trail() === null ? this.stageBox() : this.farBox()
    const box = { left: -x, right: width - x, top: top - y, bottom: height - y }
    return this.generations().map(({ generation, y }) => {
      return { generation, y, text: say(generation, personsInView(mounted, generation, zoom, box)) }
    })
  })
  protected readonly rulerShift = computed(() => `translateY(${Math.round(this.view().y)}px)`)
  readonly canGrow = computed(() => this.drawing().ancestors.some(({ kind }) => kind === 'more'))
  /** The way down from whoever is in the middle, once the focus is out of sight. */
  protected readonly trail = computed<TreeTrailStep[] | null>(() => {
    const [layout, view, stage] = [this.layout(), this.view(), this.stageBox()]
    const { width, height, top } = stage
    const isFocusSeen = view.x > 0 && view.x < width && view.y > top && view.y - view.zoom < height
    if (isFocusSeen) return null
    const at = { x: width / 2 - view.x, y: (top + height) / 2 - view.y }
    const here = nearestPerson(layout, view.zoom, at)
    return here === null || here.spot.row < TRAIL_FROM ? null : treeTrail(layout, here.spot.mark.id)
  })

  /** Generations above the highest one that is in sight. */
  protected readonly higher = computed(() => {
    const [{ y, zoom }, { top }] = [this.view(), this.stageBox()]
    let highest = 0
    for (const [row, { foot, full }] of this.layout().rows) {
      if (row > highest && full > 0 && y + foot * zoom > top) highest = row
    }
    return this.known() - highest
  })

  constructor() {
    effect(() => {
      const drawing = this.drawing()
      untracked(() => {
        this.receive(drawing)
        this.lastLayout = this.layout()
      })
    })
    effect(() => {
      const own = this.own()
      untracked(() => this.windowChange.emit(own))
    })
    effect(() => {
      this.view()
      untracked(() => this.awaitRest())
    })
    const destroyed = inject(DestroyRef)
    destroyed.onDestroy(() => {
      this.stopGliding()
      clearTimeout(this.restEnd)
      clearTimeout(this.foundEnd)
    })
    afterNextRender(() => this.start(destroyed))
  }

  /** Whether what grew can be drawn now, without anything moving under a finger. */
  isAtRest(): boolean {
    const isMoving = this.resting() || this.gliding() || this.approaching()
    return this.isArmed && !isMoving && this.pressed === null && this.fingers.size === 0
  }

  protected take(action: string): void {
    if (action === 'zoomIn') this.zoomIn()
    else if (action === 'zoomOut') this.zoomOut()
    else if (action === 'whole') this.showWhole()
    else if (action === 'toFocus') this.showFocus()
    else this.openHigher()
  }

  zoomIn(): void {
    this.zoom(ZOOM_STEP)
  }

  zoomOut(): void {
    this.zoom(1 / ZOOM_STEP)
  }

  /** One step, without waiting for anybody to come near. */
  openHigher(): void {
    const { width, height, top } = this.stageBox()
    const near = edgesNear(this.layout(), this.view(), { width, height, top }, true)
    this.ask(near, { raise: true })
  }

  showWhole(): void {
    this.disarm()
    this.approachTo(wholeWindow(this.layout(), this.stageBox()))
  }

  /** As it is when it opens. */
  showFocus(): void {
    this.disarm()
    this.cursor.set(this.focusId())
    this.found.set(null)
    this.approachTo(null)
  }

  protected visit({ mark }: TreeTrailStep): void {
    // The click that a drag with a mouse ends in, when it ends on the name it began on.
    if (this.wasDragged) return
    if (mark.id !== this.focusId()) return this.goTo(mark.id)
    this.showFocus()
    // The name that was pressed is no longer there.
    this.isCursorDue = true
    this.focusCursor()
  }

  /** Around the card where the keyboard is, or the middle once it is out of sight. */
  private zoom(factor: number): void {
    const [{ width, height }, view] = [this.size(), this.view()]
    const card = this.placedAt(this.cursor())
    const at = { x: view.x + (card?.x ?? 0), y: view.y + (card?.y ?? 0) }
    const isSeen = at.x >= 0 && at.x <= width && at.y >= 0 && at.y <= height
    const around = isSeen ? at : { x: width / 2, y: height / 2 }
    const next = zoomedAround(around, view, this.within(view.zoom * factor))
    if (next.zoom === view.zoom) return
    this.isArmed = true
    this.approachTo(next)
  }

  protected press(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const step = STEPS[event.key]
    const isUp = step === 'father'
    if (isUp && this.layout().byId.get(this.cursor())?.mark.kind === 'more') {
      // The way up from a note is what it stands for.
      this.ask([this.cursor()], { climb: true })
    } else if (step) {
      const to = stepOnTree(
        this.drawing(),
        this.cursor(),
        isUp && event.shiftKey ? 'mother' : step,
        ({ id }) => this.layout().byId.has(id)
      )
      if (to !== null) this.goTo(to)
    } else if (event.key === '+') this.zoom(ZOOM_STEP)
    else if (event.key === '-') this.zoom(1 / ZOOM_STEP)
    else if (event.key === '0') this.showWhole()
    else if (event.key === 'Home') this.goTo(this.focusId())
    else if ((event.key === 'Enter' || event.key === ' ') && this.isMark(event.target)) {
      // The smallest marks are no buttons of the browser. Their name was said, so there is no
      // need to come nearer first.
      this.pressMark(this.cursor())
    } else return
    event.preventDefault()
  }

  protected tap(event: MouseEvent): void {
    if (this.wasDragged) return
    const target = event.target as Element
    const action = target.closest<HTMLElement>('[data-action]')
    if (action !== null) {
      return this.takeAction(action.dataset['of']!, action.dataset['action'] as TreeMarkAction)
    }
    const direct = target.closest<HTMLElement>('[data-mark]')?.dataset['mark']
    const [at, { x, y, zoom }] = [this.pointOf(event), this.view()]
    const near = nearestPerson(this.layout(), zoom, { x: at.x - x, y: at.y - y })
    const id = direct ?? (near !== null && near.distance <= REACH ? near.spot.mark.id : null)
    if (id === null) return
    const { mark, size } = this.placedAt(id)!
    // Nobody can tell who a dot or a face without a name is: a finger comes nearer to them.
    const isNamed = size === 'full' || size === 'small'
    if (isNamed || mark.id === this.focusId()) this.pressMark(mark.id)
    else this.goTo(mark.id)
  }

  /** With Ctrl it enlarges, as a pinch on a trackpad does; alone it moves what is out of sight. */
  protected wheel(event: WheelEvent): void {
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault()
      this.zoomTo(this.view().zoom * Math.exp(-event.deltaY / 200), this.pointOf(event))
      return
    }
    const [{ box }, view, stage] = [this.layout(), this.view(), this.stageBox()]
    const { x: left, y: foot, zoom } = view
    const isWide = left + box.left * zoom < 0 || left + box.right * zoom > stage.width
    const isTall = foot + box.top * zoom < stage.top || foot + box.bottom * zoom > stage.height
    const [x, y] = event.shiftKey ? [event.deltaY, 0] : [event.deltaX, event.deltaY]
    const by = { x: isWide ? -x : 0, y: isTall ? -y : 0 }
    const next = keptIn(moved(view, by), box, stage)
    // Nothing left that way: the wheel is for the page.
    if (next.x === view.x && next.y === view.y) return
    event.preventDefault()
    this.stopGliding()
    this.isArmed = true
    this.own.set(next)
  }

  protected touch(event: PointerEvent): void {
    if (event.button !== 0) return
    if (this.fingers.size === 0) {
      this.wasDragged = false
      this.pressedAt = { x: event.clientX, y: event.clientY }
    }
    this.fingers.set(event.pointerId, this.pointOf(event))
  }

  protected drag(event: PointerEvent): void {
    const before = this.fingers.get(event.pointerId)
    if (before === undefined) return
    // Let go outside, before the drawing had captured it.
    if (event.buttons === 0) return this.release(event)
    const now = this.pointOf(event)
    const other = [...this.fingers].find(([id]) => id !== event.pointerId)?.[1]
    if (!this.wasDragged) {
      const { x, y } = this.pressedAt
      const isTremor = Math.hypot(event.clientX - x, event.clientY - y) < TREMOR
      if (other === undefined && isTremor) return
      this.wasDragged = true
      this.stopGliding()
    }
    // From here on the browser owes it every move, also outside; a tap must not get this far.
    this.stage().nativeElement.setPointerCapture?.(event.pointerId)
    this.fingers.set(event.pointerId, now)
    if (other === undefined) {
      this.move({ x: now.x - before.x, y: now.y - before.y })
      return
    }
    const [from, to] = [middle(before, other), middle(now, other)]
    const factor = distance(now, other) / Math.max(1, distance(before, other))
    this.zoomTo(this.view().zoom * factor, from)
    this.move({ x: to.x - from.x, y: to.y - from.y })
  }

  protected release(event: PointerEvent): void {
    this.fingers.delete(event.pointerId)
    if (this.fingers.size > 0) return
    this.awaitRest()
    // After the click that a drag with a mouse ends in. The next one may come without a pointer.
    setTimeout(() => (this.wasDragged = false))
  }

  protected arrive(event: Event): void {
    if (event.target === this.layer().nativeElement) this.stopGliding()
  }

  /** A browser that brings what has the focus into sight must not move the stage under it. */
  protected unscroll(): void {
    const stage = this.stage().nativeElement
    stage.scrollTop = 0
    stage.scrollLeft = 0
  }

  private isMark(target: EventTarget | null): boolean {
    return target instanceof Element && target.hasAttribute('data-mark')
  }

  private placedAt(id: string): PlacedMark | undefined {
    const spot = this.layout().byId.get(id)
    return spot && placed(this.layout(), spot, this.zoomed())
  }

  private pressMark(id: string): void {
    const [drawing, one, window] = [this.drawing(), this.placedAt(id), this.view()]
    if (one === undefined) return
    const { mark } = one
    if (mark.kind === 'reference') return this.goHome(mark)
    if (mark.kind !== 'person' && mark.kind !== 'more') return
    const spot = this.layout().byId.get(id)!
    // Too small to be a button.
    if (!isPressable(one)) return this.goTo(id)
    // What an edge opens grows out of the person under it.
    const from = mark.kind === 'more' ? this.layout().spots[spot.child].mark.id : id
    const { x, y } = this.placedAt(from)!
    this.stopGliding()
    this.disarm()
    this.pressed = { mark, id: from, window, at: { x: window.x + x, y: window.y + y } }
    this.cursor.set(from)
    this.found.set(null)
    if (drawing === this.drawing()) this.choose.emit(mark)
  }

  private takeAction(id: string, action: TreeMarkAction): void {
    if (action === 'repeated') {
      const other = otherPlace(this.drawing(), id, this.visited)
      if (other === null) return
      this.visited = other
      return this.find(other)
    }
    const mark = this.layout().byId.get(id)?.mark
    if (mark) this.act.emit({ mark, action })
  }

  /** From a reference to the one place where they are drawn in full, once it is there. */
  private goHome({ id, home }: TreeMark): void {
    if (home === undefined) return
    this.visited = id
    if (this.layout().byId.has(home)) return this.find(home)
    this.isArmed = true
    this.due = { travel: home }
    this.travel.emit(home)
  }

  /** Goes there and marks them for a moment. */
  private find(id: string): void {
    this.goTo(id)
    this.found.set(id)
    clearTimeout(this.foundEnd)
    this.foundEnd = setTimeout(() => this.found.set(null), FOUND_MS)
  }

  private disarm(): void {
    this.isArmed = false
    this.due = null
    clearTimeout(this.restEnd)
    this.resting.set(false)
  }

  /** Starts to wait again with each move. */
  private awaitRest(): void {
    clearTimeout(this.restEnd)
    this.resting.set(this.isArmed)
    if (this.isArmed) this.restEnd = setTimeout(() => this.beStill(), REST_MS)
  }

  private beStill(): void {
    // Whatever ends a glide waits again.
    if (this.gliding() || this.approaching()) return
    if (this.pressed !== null || this.fingers.size > 0) return
    this.resting.set(false)
    const [layout, view, stage] = [this.layout(), this.view(), this.stageBox()]
    // Whoever is on a note is about to press it.
    const open = edgesNear(layout, view, stage).filter((id) => id !== this.cursor())
    this.sayRest(open, false)
  }

  private ask(open: string[], due: NonNullable<typeof this.due>): void {
    if (open.length === 0) return
    this.stopGliding()
    this.isArmed = true
    this.due = due
    clearTimeout(this.restEnd)
    this.resting.set(false)
    this.sayRest(open, true)
  }

  private sayRest(open: string[], isAsked: boolean): void {
    const near = placesNear(this.layout(), this.view(), this.stageBox())
    this.rest.emit({ open, near: [...near, this.cursor()], isAsked })
  }

  /**
   * The same drawing with more generations, or fewer far away: one card stays where it is.
   * Says no when the drawing is another one.
   */
  private grow(before: TreeDrawing | null, drawing: TreeDrawing): boolean {
    const [was, layout] = [this.lastLayout, this.layout()]
    const isSame = before?.ancestors[0].key === drawing.ancestors[0].key
    if (!isSame || was === null || before?.growth === drawing.growth) return false
    if (before?.start !== drawing.start || this.pressed !== null) return false
    const stage = this.stageBox()
    const window = this.own() ?? openingFrame(was, stage)
    const finger = [...this.fingers.values()][0] ?? null
    const cursor = this.hasFocus() ? this.cursor() : null
    // Two can stand equally near to the middle: it stays the same one from step to step.
    const isUntouched = finger === null && cursor === null && this.held?.window === this.own()
    let anchor =
      (isUntouched ? was.byId.get(this.held!.id) : undefined) ??
      anchorOf(was, window, stage, { finger, cursor })
    // A note that opened leaves its place to whoever is under it.
    if (!layout.byId.has(anchor.mark.id)) anchor = was.spots[anchor.child] ?? was.spots[0]
    if (!layout.byId.has(anchor.mark.id)) return false
    const hadFocus = this.hasFocus()
    this.stopGliding()
    this.framed = null
    const next = anchoredWindow(was, layout, window, anchor)
    this.own.set(next)
    this.held = { id: anchor.mark.id, window: next }
    const due = this.due
    this.due = null
    // The note is gone: whoever was on it is on the first of those it stood for.
    if (!layout.byId.has(this.cursor())) {
      const below = was.byId.get(this.cursor())
      const under = below && was.spots[below.child]?.mark.id
      const at = layout.spots.findIndex(({ mark }) => mark.id === under)
      const next = layout.spots.find(({ child, mark }) => child === at && mark.kind !== 'more')
      this.cursor.set((next ?? layout.spots[Math.max(0, at)]).mark.id)
      if (due !== null && 'climb' in due) this.goTo(this.cursor())
    }
    // What is of another size can be another element.
    if (hadFocus) this.focusCursor()
    if (due !== null && 'travel' in due) {
      if (layout.byId.has(due.travel)) this.find(due.travel)
    } else if (due !== null && 'raise' in due) this.raise(was)
    this.awaitRest()
    return true
  }

  /** Brings the end of what just opened nearest to the middle into the stage. */
  private raise(was: TreeLayout): void {
    const [layout, view, stage] = [this.layout(), this.view(), this.farBox()]
    const middle = { x: stage.width / 2 - view.x, y: (stage.top + stage.height) / 2 - view.y }
    let nearest: { spot: TreeSpot; distance: number } | null = null
    for (const spot of layout.spots) {
      if (spot.mark.kind === 'more' || was.byId.has(spot.mark.id)) continue
      const foot = layout.rows.get(spot.row)!.foot
      const distance = Math.hypot(spot.x * view.zoom - middle.x, foot * view.zoom - middle.y)
      if (nearest === null || distance < nearest.distance) nearest = { spot, distance }
    }
    if (nearest === null) return
    const end = this.endOfLine(nearest.spot)
    this.glide(showing(view, boxAround(placed(layout, end, view.zoom)), stage))
  }

  /** Another drawing: from the card that was pressed, or as it was left. */
  private receive(drawing: TreeDrawing): void {
    const [before, pressed] = [this.last, this.pressed]
    this.last = drawing
    // The same places, with a portrait more or in another language.
    if (before !== null && placesOf(before) === placesOf(drawing)) return
    if (this.grow(before, drawing)) return
    this.disarm()
    this.pressed = null
    this.found.set(null)
    const layout = this.layout()
    const hadFocus = this.hasFocus()
    const [focus] = drawing.ancestors
    const isRefocused = pressed?.mark.kind === 'person' && focus.key === pressed.mark.key
    const anchor =
      pressed?.mark.kind === 'more' && before?.ancestors[0].key === focus.key
        ? layout.byId.get(pressed.id)
        : undefined
    // More or fewer generations of the same person: whoever was in the middle stays there.
    const kept = pressed === null ? this.keptAcross(before) : null
    const cursor = kept !== null && layout.byId.has(this.cursor()) ? this.cursor() : kept?.id
    this.cursor.set(anchor?.mark.id ?? cursor ?? focus.id)
    if (hadFocus) this.focusCursor()
    if (kept !== null) {
      this.stopGliding()
      this.own.set(kept.window)
      return
    }
    if (pressed === null || (!isRefocused && anchor === undefined)) {
      this.stopGliding()
      this.own.set(this.window())
      return
    }
    const { at, window } = pressed
    if (isRefocused) return this.glideAfter({ zoom: window.zoom, ...at }, null)
    const foot = placed(layout, anchor!, window.zoom)
    const start = { zoom: window.zoom, x: at.x - foot.x, y: at.y - foot.y }
    // To the new end of the line, so that the next step is under the same finger.
    const end = this.endOfLine(anchor!)
    this.glideAfter(
      start,
      this.framing(() => frameOfLine(this.layout(), end, this.farBox())) ?? this.reading(end, start)
    )
  }

  private framing(again: () => TreeWindow | null): TreeWindow | null {
    const window = again()
    this.framed = window && { window: this.kept(window), again }
    return this.framed?.window ?? null
  }

  private kept(window: TreeWindow): TreeWindow {
    return keptIn(window, this.layout().box, this.stageBox())
  }

  /** The way on farther up from there, or the last one who is known. */
  private endOfLine(from: TreeSpot): TreeSpot {
    const { spots } = this.layout()
    const above = new Set([spots.indexOf(from)])
    let end = from
    for (const [at, spot] of spots.entries()) {
      if (!above.has(spot.child)) continue
      above.add(at)
      if (spot.row > end.row || (spot.row === end.row && spot.mark.kind === 'more')) end = spot
    }
    return end
  }

  /** The window that shows whom the one before did, in a drawing of another depth. */
  private keptAcross(before: TreeDrawing | null): { id: string; window: TreeWindow | null } | null {
    const [own, layout, stage] = [this.own(), this.layout(), this.stageBox()]
    const was = this.lastLayout
    if (was === null || before?.ancestors[0].key !== layout.spots[0].mark.key) return null
    if (own === null) return { id: this.focusId(), window: null }
    // All of it stays all of it.
    if (own.zoom === wholeWindow(was, stage).zoom) {
      return { id: this.cursor(), window: wholeWindow(layout, stage) }
    }
    const middle = { x: stage.width / 2 - own.x, y: (stage.top + stage.height) / 2 - own.y }
    const seen = nearestPerson(was, own.zoom, middle)!.spot
    let spot = seen
    // Of a line that is closed, the last one who is still there.
    while (spot.child >= 0 && !layout.byId.has(spot.mark.id)) spot = was.spots[spot.child]
    const now = layout.byId.get(spot.mark.id)
    if (now === undefined || now.row === 0) return { id: this.focusId(), window: null }
    if (isReadable(was, seen, own.zoom)) {
      const frame = this.framing(() =>
        frameFrom(this.layout(), now, now.row < TRAIL_FROM ? this.stageBox() : this.farBox())
      )
      if (frame !== null) return { id: now.mark.id, window: frame }
    }
    const at = placed(was, seen, own.zoom)
    const ratio = was.rows.get(spot.row)!.room / layout.rows.get(now.row)!.room
    const window = centredOn(layout, now, this.within(own.zoom * ratio), {
      ...{ x: own.x + at.x, y: own.y + at.y },
    })
    return { id: now.mark.id, window: keptIn(window, layout.box, stage) }
  }

  /** Draws the start first, or there would be nothing to glide from. */
  private glideAfter(start: TreeWindow, to: TreeWindow | null): void {
    this.stopGliding()
    this.own.set(start)
    afterNextRender(
      () => {
        this.layer().nativeElement.getBoundingClientRect()
        this.glide(to)
      },
      { injector: this.injector }
    )
  }

  /** Slides there; a drawing of another size has to come nearer or go away instead. */
  private glide(to: TreeWindow | null): void {
    const [from, end] = [this.view(), to ?? this.opening()]
    if (Math.abs(end.zoom - from.zoom) > 0.01 * from.zoom) return this.approachTo(to)
    // A glide has everything between both ends in the page.
    const { width, height } = this.size()
    const isFar = Math.abs(end.x - from.x) > width || Math.abs(end.y - from.y) > height
    if (isFar) return this.approachTo(to)
    this.stopGliding()
    this.glideFrom.set(from)
    this.gliding.set(true)
    this.glideEnd = setTimeout(() => this.stopGliding(), GLIDE_ENDS)
    this.own.set(to && keptIn(to, this.layout().box, this.stageBox()))
  }

  /** Comes nearer step by step, so that one sees where it is going. */
  private approachTo(to: TreeWindow | null): void {
    this.stopGliding()
    const from = this.view()
    const kept = to && keptIn(to, this.layout().box, this.stageBox())
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return this.own.set(kept)
    let start: number | null = null
    const pressed = document.activeElement
    let hadFocus = false
    const move = (now: number) => {
      start ??= now
      hadFocus ||= this.hasFocus()
      const progress = (now - start) / APPROACH_MS
      if (progress >= 1) {
        const holder = document.activeElement
        // It may have gone elsewhere meanwhile, and stays there.
        const isFree = holder === document.body || holder === pressed || this.hasFocus()
        const isCursorDue = (hadFocus || this.isCursorDue) && isFree
        this.stopGliding()
        this.own.set(kept)
        // A dot that became a card is another element.
        if (isCursorDue) this.focusCursor()
        return
      }
      // The opening is another one once the person who was chosen stands over its foot.
      this.own.set(approached(from, kept ?? this.opening(), progress))
      this.approach = requestAnimationFrame(move)
    }
    this.approaching.set(true)
    this.approach = requestAnimationFrame(move)
  }

  private stopGliding(): void {
    clearTimeout(this.glideEnd)
    cancelAnimationFrame(this.approach)
    this.gliding.set(false)
    this.approaching.set(false)
    this.isCursorDue = false
    this.glideFrom.set(null)
    this.awaitRest()
  }

  private goTo(id: string): void {
    const spot = this.layout().byId.get(id)
    if (spot === undefined) return
    this.isArmed = true
    this.cursor.set(id)
    this.found.set(null)
    const [view, to] = [this.view(), this.reading(spot, this.view())]
    if (to.x !== view.x || to.y !== view.y || to.zoom !== view.zoom) this.glide(to)
    this.isCursorDue = true
    this.focusCursor()
  }

  /** The window that lets one read a card: the same one when it already does. */
  private reading(spot: TreeSpot, from: TreeWindow): TreeWindow {
    const [layout, stage] = [this.layout(), this.farBox()]
    if (isReadable(layout, spot, from.zoom)) {
      return showing(from, boxAround(placed(layout, spot, from.zoom)), stage)
    }
    const middle = { x: stage.width / 2, y: stage.top + (stage.height - stage.top) * 0.6 }
    return centredOn(layout, spot, this.within(namingZoom(layout, spot)), middle)
  }

  private hasFocus(): boolean {
    return this.stage().nativeElement.contains(document.activeElement)
  }

  private focusCursor(): void {
    afterNextRender(
      () =>
        [...this.stage().nativeElement.querySelectorAll<HTMLElement>('[data-mark]')]
          .find(({ dataset }) => dataset['mark'] === this.cursor())
          ?.focus({ preventScroll: true }),
      { injector: this.injector }
    )
  }

  private move(by: TreePoint): void {
    this.isArmed = true
    this.own.set(keptIn(moved(this.view(), by), this.layout().box, this.stageBox()))
  }

  private zoomTo(zoom: number, at: TreePoint): void {
    this.stopGliding()
    const next = zoomedAround(at, this.view(), this.within(zoom))
    if (next.zoom === this.view().zoom) return
    this.isArmed = true
    this.own.set(keptIn(next, this.layout().box, this.stageBox()))
  }

  private within(zoom: number): number {
    const { least, most } = zoomLimits(this.layout(), this.stageBox())
    return Math.min(most, Math.max(least, zoom))
  }

  private start(destroyed: DestroyRef): void {
    const [stage, probe] = [this.stage().nativeElement, this.probe().nativeElement]
    let isMeasured = false
    // The one before: a whole screen has another size and other room in it at the same time.
    let box = this.stageBox()
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = stage
      if (probe.offsetWidth > 0) this.text.set(probe.offsetWidth / 16)
      const [before, was] = [this.size(), box]
      if (width === 0 || height === 0) return
      this.covered.set(this.coveredBy(this.stageFrame?.standing() ?? null))
      this.pillsTall.set(this.pillsRow().nativeElement.offsetHeight)
      const foot = this.footer().nativeElement
      if (foot.offsetHeight > 0) {
        this.footSize.set({ width: foot.offsetWidth, height: foot.offsetHeight })
      }
      const style = getComputedStyle(this.notch().nativeElement)
      const [top, right, bottom, left] = [
        ...[style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft],
      ].map((inset) => parseFloat(inset) || 0)
      this.insets.set({ top, side: Math.max(left, right), bottom })
      // The first time there was nothing on the stage yet, and a window that was kept is of this one.
      if (!isMeasured) {
        isMeasured = true
        this.size.set({ width, height })
        box = this.stageBox()
        return
      }
      if (before.width === width && before.height === height) return
      const whole = wholeWindow(this.layout(), was)
      this.size.set({ width, height })
      box = this.stageBox()
      // All of it stays all of it; otherwise what was in the middle stays there.
      const { framed } = this
      if (framed !== null && isSame(this.own(), framed.window)) {
        this.own.set(this.framing(framed.again))
        return
      }
      this.own.update((own) =>
        own === null
          ? null
          : own.zoom === whole.zoom
            ? wholeWindow(this.layout(), this.stageBox())
            : moved(own, { x: (width - before.width) / 2, y: (height - before.height) / 2 })
      )
    }
    measure()
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure)
      observer.observe(stage)
      observer.observe(probe)
      observer.observe(this.footer().nativeElement)
      observer.observe(this.pillsRow().nativeElement)
      destroyed.onDestroy(() => observer.disconnect())
      effect(
        (onCleanup) => {
          const standing = this.stageFrame?.standing() ?? null
          if (standing === null) return this.covered.set(0)
          observer.observe(standing)
          onCleanup(() => observer.unobserve(standing))
        },
        { injector: this.injector }
      )
    }
  }

  /** How much of the foot of the stage is behind it, unless too little would be left. */
  private coveredBy(standing: HTMLElement | null): number {
    if (standing === null || standing.offsetHeight === 0) return 0
    const { bottom, height } = this.stage().nativeElement.getBoundingClientRect()
    const by = Math.max(0, bottom - standing.getBoundingClientRect().top)
    return height - by < LEAST_FREE ? 0 : by
  }

  private pointOf({ clientX, clientY }: MouseEvent): TreePoint {
    const { left, top } = this.stage().nativeElement.getBoundingClientRect()
    return { x: clientX - left, y: clientY - top }
  }
}

function isSame(one: TreeWindow | null, other: TreeWindow): boolean {
  return one?.zoom === other.zoom && one.x === other.x && one.y === other.y
}

function placesOf({ ancestors, partners, children }: TreeDrawing): string {
  return [ancestors, partners, children]
    .map((marks) => marks.map(({ id, key }) => `${id} ${key}`).join('\n'))
    .join('\n\n')
}

function middle(a: TreePoint, b: TreePoint): TreePoint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function distance(a: TreePoint, b: TreePoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
