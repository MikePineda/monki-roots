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
import { RtIconComponent } from '../icon/icon.component'
import { STAGE_CONTROL, WHOLE_STAGE, WHOLE_STAGE_CONTROLS } from '../stage-frame/stage-control'
import { RtStageFrameComponent } from '../stage-frame/stage-frame.component'
import { RtStageToggleComponent } from '../stage-frame/stage-toggle.component'
import { RtTreeCardComponent } from './family-tree-card.component'
import {
  inSight,
  isPressable,
  nearestMark,
  treeLayout,
  type PlacedMark,
  type TreeBox,
  type TreeLayout,
} from './family-tree-layout'
import type { TreeDrawing, TreeMark, TreeMarkAction } from './family-tree-marks'
import { otherPlace, stepOnTree, type TreeStep } from './family-tree-walk'
import {
  keptIn,
  largestLeaf,
  leafWithParents,
  moved,
  resting,
  scaleOf,
  showing,
  smallestLeaf,
  treeFit,
  zoomedAround,
  type TreePoint,
  type TreeStage,
  type TreeWindow,
} from './family-tree-window'

const ZOOM_STEP = 1.6
/** Pixels a finger may tremble during a tap. */
const TREMOR = 8
/** How far from a small mark a finger still means it. */
const REACH = 22
/** Longer than any glide, for a browser that never says that it ended. */
const GLIDE_ENDS = 600
/** Drawn beyond each edge, as a part of the stage, and how often that is looked at again. */
const SPARE = 0.5

/** Of the row of controls over the whole screen. A tree that fits stands below it. */
const UNDER_CONTROLS = 60

const STEPS: Record<string, TreeStep | undefined> = {
  ArrowUp: 'father',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

const IN_THE_PAGE =
  'relative left-1/2 block w-[min(100vw,80rem)] -translate-x-1/2 border-y border-hairline-strong ' +
  'md:w-[min(100vw-4rem,80rem)] md:border-x'

const CONTROL =
  'ring-inside flex h-(--target) w-16 cursor-pointer items-center justify-center text-accent ' +
  'transition-colors hover:text-accent-hover active:text-accent-pressed'

let created = 0

/** What was pressed, so that the next drawing starts from where it was. */
interface Pressed {
  mark: TreeMark
  /** Where the foot of the mark was on the stage; for a `more`, of the person under it. */
  id: string
  at: TreePoint
  window: TreeWindow
  /** The size was chosen by hand. */
  isOwnSize: boolean
}

/**
 * A family tree as it is drawn by hand: whoever is in focus, the ancestors above, partners
 * beside and children below, cards joined by thin lines. One finger moves it, two enlarge
 * it, and there is a button for each. The nearer to the focus, the larger the card.
 *
 * It mounts what is in sight and a margin, so portraits are asked for only there. It says
 * what was pressed (`choose`) and draws what it is given: when the next drawing has that
 * person in focus, it glides there from where the card was.
 */
@Component({
  selector: 'rt-family-tree',
  imports: [RtIconComponent, RtStageToggleComponent, RtTreeCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'shell()',
    '[attr.data-window]': 'place()',
    '[attr.data-moving]': 'gliding() || null',
  },
  template: `
    <div
      #stage
      data-tree-stage
      role="application"
      [class]="
        'relative w-full cursor-grab touch-none overflow-hidden bg-surface-0 select-none ' +
        (isWholeScreen() ? 'h-full' : 'h-[calc(100dvh-20rem)] min-h-96')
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
          @for (line of mounted().lines; track $index) {
            @if (line.kind === 'couple') {
              <path class="fill-none stroke-ink-3 stroke-3" [attr.d]="line.path" />
              <path class="fill-none stroke-surface-0 stroke-1" [attr.d]="line.path" />
            } @else {
              <path
                class="fill-none stroke-hairline-strong stroke-1"
                [attr.stroke-dasharray]="line.kind === 'gap' ? '3 4' : null"
                [attr.d]="line.path"
              />
            }
          }
        </svg>
        @for (placed of mounted().marks; track placed.mark.id) {
          <rt-tree-card
            [placed]="placed"
            [text]="text()"
            [isFocus]="placed.mark.id === focusId()"
            [openLabel]="openLabel()"
            [reachable]="placed.mark.id === cursor()"
            [found]="placed.mark.id === found()"
          />
        }
      </div>
    </div>
    @if (beyond(); as count) {
      <p
        data-testid="familyTree.beyond"
        [class]="
          'type-caption pointer-events-none absolute inset-x-0 bg-surface-0 text-center text-ink-2 ' +
          (isWholeScreen()
            ? 'bottom-0 pt-0.5 pb-[max(--spacing(0.5),env(safe-area-inset-bottom))]'
            : 'top-0 py-0.5')
        "
      >
        {{ beyondLabel()(count) }}
      </p>
    }
    <p hidden [id]="keysId">{{ keysLabel() }}</p>
    <div [class]="controls()">
      <button
        type="button"
        data-testid="familyTree.zoomOut"
        [class]="control()"
        (click)="zoom(1 / step)"
      >
        <rt-icon name="minus" [label]="zoomOutLabel()" />
      </button>
      <button
        type="button"
        data-testid="familyTree.zoomIn"
        [class]="control()"
        (click)="zoom(step)"
      >
        <rt-icon name="plus" [label]="zoomInLabel()" />
      </button>
      <button
        type="button"
        data-testid="familyTree.whole"
        [class]="control()"
        (click)="showWhole()"
      >
        <rt-icon name="square-square" [label]="wholeLabel()" />
      </button>
      <button
        type="button"
        data-testid="familyTree.toFocus"
        [class]="control()"
        (click)="showFocus()"
      >
        <rt-icon name="target" [label]="focusLabel()" />
      </button>
      <rt-stage-toggle [inRow]="control()" />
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
  /** What pressing the focus does. */
  readonly openLabel = input.required<string>()
  readonly wholeLabel = input.required<string>()
  readonly focusLabel = input.required<string>()
  readonly zoomInLabel = input.required<string>()
  readonly zoomOutLabel = input.required<string>()

  /** Says that so many generations more are known, when the farthest have no room. */
  readonly beyondLabel = input.required<(count: number) => string>()

  /** Somebody, or the way to what is not drawn. */
  readonly choose = output<TreeMark>()
  /** Everything but the way to another place of the same person, which it knows. */
  readonly act = output<{ mark: TreeMark; action: TreeMarkAction }>()
  /** Moved or enlarged; `null` when all of it is in sight. */
  readonly windowChange = output<TreeWindow | null>()

  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage')
  private readonly layer = viewChild.required<ElementRef<HTMLElement>>('layer')
  private readonly probe = viewChild.required<ElementRef<HTMLElement>>('probe')
  private readonly injector = inject(Injector)

  private readonly stageFrame = inject(RtStageFrameComponent, { optional: true })
  /** The drawing has the whole screen. */
  protected readonly isWholeScreen = computed(() => this.stageFrame?.isWhole() ?? false)
  protected readonly shell = computed(() => (this.isWholeScreen() ? WHOLE_STAGE : IN_THE_PAGE))
  protected readonly controls = computed(() =>
    this.isWholeScreen()
      ? WHOLE_STAGE_CONTROLS
      : 'flex justify-center gap-1 border-t border-hairline sm:gap-6'
  )
  protected readonly control = computed(() => (this.isWholeScreen() ? STAGE_CONTROL : CONTROL))
  protected readonly step = ZOOM_STEP
  protected readonly keysId = `rt-family-tree-${++created}`

  private readonly size = signal<TreeStage>({ width: 390, height: 560 })
  protected readonly text = signal(1)
  /** `null` while all of it is in sight. */
  private readonly own = signal<TreeWindow | null>(null)
  protected readonly gliding = signal(false)
  private readonly glideFrom = signal<TreeWindow | null>(null)
  protected readonly cursor = signal('')
  protected readonly found = signal<string | null>(null)

  private readonly fingers = new Map<number, TreePoint>()
  private pressedAt: TreePoint = { x: 0, y: 0 }
  private wasDragged = false
  private pressed: Pressed | null = null
  private last: TreeDrawing | null = null
  private glideEnd: ReturnType<typeof setTimeout> | undefined

  protected readonly focusId = computed(() => this.drawing().ancestors[0].id)
  private readonly top = computed(() => (this.isWholeScreen() ? UNDER_CONTROLS : 0))
  /** What a tree that is in sight whole has of the stage. */
  private readonly room = computed<TreeStage>(() => {
    const { width, height } = this.size()
    return { width, height: height - this.top() }
  })
  private readonly fit = computed(() => treeFit(this.drawing(), this.room(), this.text()))
  private readonly leaf = computed(() => this.own()?.leaf ?? this.fit().leaf)
  private readonly layout = computed(() => this.layoutAt(this.leaf()))
  private readonly view = computed(() => this.own() ?? this.rest(this.leaf(), this.layout()))
  protected readonly beyond = computed(() => {
    const { hidden, top } = this.layout()
    return hidden === 0 ? 0 : Math.max(hidden, (this.drawing().known ?? 0) - top)
  })
  protected readonly shift = computed(() => {
    const { x, y } = this.view()
    return `translate(${Math.round(x)}px, ${Math.round(y)}px)`
  })
  protected readonly place = computed(() => {
    const { x, y, leaf } = this.view()
    return [x, y, leaf].map(Math.round).join(' ')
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
    const layout = this.layout()
    const { marks, lines } = inSight(layout, this.sight())
    // What has the focus stays in the page, also out of sight.
    const cursor = layout.marks.find(({ mark }) => mark.id === this.cursor())
    return { lines, marks: cursor && !marks.includes(cursor) ? [...marks, cursor] : marks }
  })

  constructor() {
    effect(() => {
      const drawing = this.drawing()
      untracked(() => this.receive(drawing))
    })
    effect(() => {
      const own = this.own()
      untracked(() => this.windowChange.emit(own))
    })
    const destroyed = inject(DestroyRef)
    destroyed.onDestroy(() => clearTimeout(this.glideEnd))
    afterNextRender(() => this.start(destroyed))
  }

  protected showWhole(): void {
    this.glide(null)
  }

  protected showFocus(): void {
    const [{ width, height }, leaf] = [this.size(), this.beside(this.leaf())]
    this.cursor.set(this.focusId())
    this.found.set(null)
    this.glide({ leaf, x: width / 2, y: height * 0.7 })
  }

  /** Around the card where the keyboard is, or the middle once it is out of sight. */
  protected zoom(factor: number): void {
    const [{ width, height }, view] = [this.size(), this.view()]
    const card = this.layout().marks.find(({ mark }) => mark.id === this.cursor())
    const at = { x: view.x + (card?.x ?? 0), y: view.y + (card?.y ?? 0) }
    const isSeen = at.x >= 0 && at.x <= width && at.y >= 0 && at.y <= height
    this.zoomTo(this.leaf() * factor, isSeen ? at : { x: width / 2, y: height / 2 })
  }

  protected press(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const step = STEPS[event.key]
    if (step) {
      const to = stepOnTree(
        this.drawing(),
        this.cursor(),
        step === 'father' && event.shiftKey ? 'mother' : step,
        ({ id }) => this.layout().marks.some((one) => one.mark.id === id && isPressable(one))
      )
      if (to !== null) this.goTo(to)
    } else if (event.key === '+') this.zoom(ZOOM_STEP)
    else if (event.key === '-') this.zoom(1 / ZOOM_STEP)
    else if (event.key === '0') this.showWhole()
    else if (event.key === 'Home') this.goTo(this.focusId())
    else if ((event.key === 'Enter' || event.key === ' ') && this.isMark(event.target)) {
      // The smallest marks are no buttons of the browser.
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
    if (direct !== undefined) return this.pressMark(direct)
    const [at, { x, y }] = [this.pointOf(event), this.view()]
    const { mark, distance } = nearestMark(
      { marks: this.mounted().marks.filter(isPressable) },
      { x: at.x - x, y: at.y - y }
    )
    if (distance <= REACH) this.pressMark(mark.mark.id)
  }

  /** With Ctrl it enlarges, as a pinch on a trackpad does; alone it moves what is out of sight. */
  protected wheel(event: WheelEvent): void {
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault()
      this.zoomTo(this.leaf() * Math.exp(-event.deltaY / 200), this.pointOf(event))
      return
    }
    const [{ box }, view, stage] = [this.layout(), this.view(), this.size()]
    const isWide = view.x + box.left < 0 || view.x + box.right > stage.width
    const isTall = view.y + box.top < 0 || view.y + box.bottom > stage.height
    const [x, y] = event.shiftKey ? [event.deltaY, 0] : [event.deltaX, event.deltaY]
    const by = { x: isWide ? -x : 0, y: isTall ? -y : 0 }
    const next = keptIn(moved(view, by), box, stage)
    // Nothing left that way: the wheel is for the page.
    if (next.x === view.x && next.y === view.y) return
    event.preventDefault()
    this.stopGliding()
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
    this.zoomTo(this.leaf() * factor, from)
    this.move({ x: to.x - from.x, y: to.y - from.y })
  }

  protected release(event: PointerEvent): void {
    this.fingers.delete(event.pointerId)
    if (this.fingers.size > 0) return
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

  private pressMark(id: string): void {
    const [drawing, { marks }, window] = [this.drawing(), this.layout(), this.view()]
    const placed = marks.find((one) => one.mark.id === id)
    if (placed === undefined) return
    const { mark } = placed
    const ancestor = drawing.ancestors.find((one) => one.id === id)
    // Too small to be a button: the person under it, whose drawing shows what is above.
    if (mark.kind === 'more' && !isPressable(placed)) {
      return this.pressMark(drawing.ancestors[ancestor!.child].id)
    }
    if (!isPressable(placed)) return
    // What an edge opens grows out of the person under it.
    const from = mark.kind === 'more' ? drawing.ancestors[ancestor!.child].id : id
    const { x, y } = marks.find((one) => one.mark.id === from)!
    this.pressed = {
      ...{ mark, id: from, window, at: { x: window.x + x, y: window.y + y } },
      isOwnSize: Math.abs(window.leaf - this.fit().leaf) > 0.01,
    }
    this.cursor.set(from)
    this.found.set(null)
    this.choose.emit(mark)
  }

  private takeAction(id: string, action: TreeMarkAction): void {
    if (action === 'repeated') {
      const other = otherPlace(this.drawing(), id)
      if (other !== null) {
        this.goTo(other)
        this.found.set(other)
      }
      return
    }
    const mark = this.layout().marks.find((one) => one.mark.id === id)?.mark
    if (mark) this.act.emit({ mark, action })
  }

  /** Another drawing: from the card that was pressed, or as it was left. */
  private receive(drawing: TreeDrawing): void {
    const [before, pressed] = [this.last, this.pressed]
    this.last = drawing
    // The same places, with a portrait more or in another language.
    if (before !== null && placesOf(before) === placesOf(drawing)) return
    this.pressed = null
    this.found.set(null)
    const { marks } = this.layout()
    const hadFocus = this.stage().nativeElement.contains(document.activeElement)
    const [focus] = drawing.ancestors
    const isRefocused = pressed?.mark.kind === 'person' && focus.key === pressed.mark.key
    const anchor =
      pressed?.mark.kind === 'more' && before?.ancestors[0].key === focus.key
        ? marks.find(({ mark }) => mark.id === pressed.id)
        : undefined
    this.cursor.set(anchor?.mark.id ?? focus.id)
    if (hadFocus) this.focusCursor()
    if (pressed === null || (!isRefocused && anchor === undefined)) {
      this.stopGliding()
      this.own.set(this.window())
      return
    }
    const { at, window, isOwnSize } = pressed
    if (isRefocused) {
      const leaf = isOwnSize ? this.beside(this.within(window.leaf)) : this.fit().leaf
      const rest = isOwnSize ? this.rest(leaf, this.layoutAt(leaf)) : null
      return this.glideAfter({ leaf, ...at }, rest)
    }
    const layout = this.layoutAt(window.leaf)
    const index = drawing.ancestors.findIndex(({ id }) => id === pressed.id)
    const near = drawing.ancestors.filter(({ child }, at) => at === index || child === index)
    const family = layout.marks.filter(({ mark }) => near.some(({ id }) => id === mark.id))
    const foot = layout.marks.find(({ mark }) => mark.id === pressed.id) ?? layout.marks[0]
    const start = { leaf: window.leaf, x: at.x - foot.x, y: at.y - foot.y }
    this.glideAfter(start, showing(start, boxAround(family), this.size()))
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

  private glide(to: TreeWindow | null): void {
    const from = this.view()
    if (to?.leaf !== undefined && to.leaf !== from.leaf) {
      // Cards of another size are other cards: there is nothing to glide between.
      this.stopGliding()
    } else if (to !== null || this.fit().leaf === from.leaf) {
      this.glideFrom.set(from)
      this.gliding.set(true)
      clearTimeout(this.glideEnd)
      this.glideEnd = setTimeout(() => this.stopGliding(), GLIDE_ENDS)
    }
    this.own.set(to && keptIn(to, this.layoutAt(to.leaf).box, this.size()))
  }

  private stopGliding(): void {
    clearTimeout(this.glideEnd)
    this.gliding.set(false)
    this.glideFrom.set(null)
  }

  private goTo(id: string): void {
    const placed = this.layout().marks.find(({ mark }) => mark.id === id)
    if (placed === undefined) return
    this.cursor.set(id)
    this.found.set(null)
    const to = showing(this.view(), boxAround([placed]), this.size())
    if (to.x !== this.view().x || to.y !== this.view().y) this.glide(to)
    this.focusCursor()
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
    this.own.set(keptIn(moved(this.view(), by), this.layout().box, this.size()))
  }

  private zoomTo(size: number, at: TreePoint): void {
    this.stopGliding()
    const leaf = this.within(size)
    if (leaf === this.leaf()) return
    if (this.fit().isWhole && leaf <= this.fit().leaf) return this.own.set(null)
    const after = this.layoutAt(leaf)
    const next = zoomedAround(at, this.view(), this.layout(), after, leaf)
    this.own.set(keptIn(next, after.box, this.size()))
  }

  private within(leaf: number): number {
    return Math.min(largestLeaf(this.text()), Math.max(smallestLeaf(this.fit()), leaf))
  }

  /** So that the parents are in sight too. */
  private beside(leaf: number): number {
    return leafWithParents(leaf, this.fit(), this.size(), (size) => this.layoutAt(size))
  }

  private rest(leaf: number, layout: TreeLayout): TreeWindow {
    return moved(resting(leaf, layout, this.room()), { x: 0, y: this.top() })
  }

  private layoutAt(leaf: number): TreeLayout {
    return treeLayout(this.drawing(), scaleOf(leaf, this.fit(), this.room(), this.text()))
  }

  private start(destroyed: DestroyRef): void {
    const [stage, probe] = [this.stage().nativeElement, this.probe().nativeElement]
    let isMeasured = false
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = stage
      if (probe.offsetWidth > 0) this.text.set(probe.offsetWidth / 16)
      const before = this.size()
      if (width === 0 || height === 0) return
      // The first time there was nothing on the stage yet, and a window that was kept is of this one.
      if (!isMeasured) {
        isMeasured = true
        return this.size.set({ width, height })
      }
      if (before.width === width && before.height === height) return
      this.size.set({ width, height })
      // What was in the middle stays there.
      this.own.update(
        (own) =>
          own && moved(own, { x: (width - before.width) / 2, y: (height - before.height) / 2 })
      )
    }
    measure()
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure)
      observer.observe(stage)
      observer.observe(probe)
      destroyed.onDestroy(() => observer.disconnect())
    }
  }

  private pointOf({ clientX, clientY }: MouseEvent): TreePoint {
    const { left, top } = this.stage().nativeElement.getBoundingClientRect()
    return { x: clientX - left, y: clientY - top }
  }
}

function placesOf({ ancestors, partners, children }: TreeDrawing): string {
  return [ancestors, partners, children]
    .map((marks) => marks.map(({ id, key }) => `${id} ${key}`).join('\n'))
    .join('\n\n')
}

function boxAround(marks: readonly PlacedMark[]): TreeBox {
  return {
    left: Math.min(...marks.map(({ x, width }) => x - width / 2)),
    right: Math.max(...marks.map(({ x, width }) => x + width / 2)),
    top: Math.min(...marks.map(({ y, height }) => y - height)),
    bottom: Math.max(...marks.map(({ y }) => y)),
  }
}

function middle(a: TreePoint, b: TreePoint): TreePoint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function distance(a: TreePoint, b: TreePoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
