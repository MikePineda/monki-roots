import { Location } from '@angular/common'
import {
  DOCUMENT,
  Injectable,
  InjectionToken,
  Injector,
  type Type,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { NavigationEnd, NavigationStart, Router } from '@angular/router'
import { CardSharing } from '../../core/sharing/card_sharing'
import { TourMemory } from '../../core/tour/tour_memory'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
import { fanPath, treePath } from '../../domain/address/tree_path'
import type { TourStep, TourStepId } from '../../domain/tour/tour_steps'

/**
 * In the query of the first page while the tour is on it. It gives the tour an entry of its
 * own in the history, also when it is started from that very page: "back" leaves the tour
 * and nothing else. An address that says so with no tour on (a reload, a step forwards)
 * loses it at once.
 */
export const TOUR_KEY = 'tour'

/** The part that draws the tour. It loads when somebody starts it. */
export const TOUR_VIEW = new InjectionToken<() => Promise<Type<unknown>>>('TOUR_VIEW', {
  providedIn: 'root',
  factory: () => () => import('./tour').then(({ Tour }) => Tour),
})

interface Run {
  slug: string
  /** `TreeGate.timesClosed` when it started: a tree that is closed ends it. */
  closed: number
  /** The page right behind it is the first one. */
  isFromHome: boolean
}

export interface TourStart {
  /**
   * For a screen that comes before the pages and is over when the tour starts, such as the
   * answer to a link: the first page takes its place in the history, and the tour ends there
   * however it is left, also with "back".
   */
  instead?: boolean
}

/**
 * The tour of a tree: whether it is offered, on, and at which step. Any screen under
 * `/t/:slug` starts it with `start()` and turns it down with `decline()`; the layout of the
 * tree draws it over its pages (`view`), as soon as those are shown.
 *
 * It is offered until it is answered once on a device, in each tree, to whoever said who
 * they are. It always begins at the first step, and leaves whoever skips it where they were.
 */
@Injectable({ providedIn: 'root' })
export class TreeTour {
  private readonly router = inject(Router)
  private readonly location = inject(Location)
  private readonly document = inject(DOCUMENT)
  private readonly injector = inject(Injector)
  private readonly gate = inject(TreeGate)
  private readonly store = inject(TreeStore)
  private readonly memory = inject(TourMemory)
  private readonly sharing = inject(CardSharing)
  private readonly loadView = inject(TOUR_VIEW)

  private readonly run = signal<Run | null>(null)
  private readonly loaded = signal<Type<unknown> | null>(null)
  private readonly couldNot = signal(false)
  private readonly isStarting = signal(false)
  /** Pages that the tour itself is on its way to. */
  private going = 0
  /** Ended, and whoever took it has no place in the page yet. */
  private owesFocus = false

  /** The step on screen; `null` for the first one. */
  readonly step = signal<TourStepId | null>(null)
  readonly isOn = computed(() => this.run() !== null)
  readonly view = this.loaded.asReadonly()
  /** It was asked for and did not load: no connection, mostly. */
  readonly failed = this.couldNot.asReadonly()

  /** Nobody took it or turned it down on this device, in this tree. */
  readonly isNew = computed(() => {
    const slug = this.store.slug()
    return slug !== null && !this.memory.isOver(slug)
  })

  readonly isOffered = computed(() => {
    const [slug, who] = [this.store.slug(), this.store.whoLooks()]
    if (slug === null || this.isOn() || this.isStarting()) return false
    return (who === 'you' || who === 'outside') && this.isNew()
  })

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationStart && event.navigationTrigger === 'popstate') this.end()
      if (event instanceof NavigationEnd) this.arrived()
    })
    // Closed here, in another tab or by the server, or another tree: there is nothing to show.
    effect(() => {
      const run = this.run()
      if (run === null) return
      const isOver =
        this.gate.timesClosed(run.slug) !== run.closed || this.store.slug() !== run.slug
      if (!isOver) return
      untracked(() => {
        this.end()
        this.tidy()
      })
    })
  }

  /** From the first step, wherever it is called from. Says whether the tour is on. */
  async start({ instead = false }: TourStart = {}): Promise<boolean> {
    const slug = this.store.slug()
    if (slug === null || this.isOn() || this.isStarting()) return this.isOn()
    this.isStarting.set(true)
    this.couldNot.set(false)
    const closed = this.gate.timesClosed(slug)
    const from = this.router.url
    try {
      this.loaded.set(this.loaded() ?? (await this.loadView()))
    } catch {
      this.couldNot.set(true)
      if (instead) await this.go(treePath(slug), true)
      return false
    } finally {
      this.isStarting.set(false)
    }
    // Meanwhile the tree was closed, or they went somewhere else.
    const isElsewhere = this.store.slug() !== slug || this.router.url !== from
    if (isElsewhere || this.gate.timesClosed(slug) !== closed) return false
    this.memory.remember(slug)
    this.sharing.close()
    this.step.set(null)
    if (instead) await this.go(treePath(slug), true)
    await this.go(this.home(slug), false)
    this.run.set({
      ...{ slug, closed },
      isFromHome: instead || from.split('?')[0] === treePath(slug),
    })
    return true
  }

  /** "Ahora no", or going in without it: it is not offered again. */
  decline(): void {
    const slug = this.store.slug()
    if (slug !== null) this.memory.remember(slug)
    this.focusPageIfLost()
  }

  /** Shows a step, on the page that has what it points at. */
  show({ id, page }: TourStep): void {
    const run = this.run()
    if (run === null) return
    this.step.set(id)
    const url = page === 'home' ? this.home(run.slug) : fanPath(run.slug)
    if (url !== this.router.url || this.going > 0) void this.go(url, true)
  }

  /** "Saltar" and Escape: back to where they were. */
  skip(): void {
    if (this.run() === null) return
    this.end()
    this.location.back()
  }

  /** The button of the last step: they begin on the first page. */
  finish(): void {
    const run = this.run()
    if (run === null) return
    this.end()
    if (run.isFromHome) this.location.back()
    else void this.go(treePath(run.slug), true)
  }

  /** True once after the tour, for the control that started it when its page is new. */
  takesFocusBack(): boolean {
    const owed = this.owesFocus
    this.owesFocus = false
    return owed
  }

  private home(slug: string): string {
    return `${treePath(slug)}?${TOUR_KEY}=1`
  }

  private async go(url: string, replaceUrl: boolean): Promise<void> {
    this.going++
    try {
      await this.router.navigateByUrl(url, { replaceUrl })
    } finally {
      this.going--
    }
  }

  private end(): void {
    if (this.run() === null) return
    this.run.set(null)
    this.owesFocus = true
  }

  private arrived(): void {
    const { url } = this.router
    const run = this.run()
    if (run !== null) {
      // Somebody else changed the page; one that only changes its own query did not.
      const path = url.split('?')[0]
      const isOwn = path === treePath(run.slug) || path === fanPath(run.slug)
      if (this.going === 0 && !isOwn) this.end()
    } else if (this.going === 0) this.tidy()
    if (this.owesFocus) this.focusPageIfLost()
  }

  /** Takes the tour out of an address that still has it, in the same entry of the history. */
  private tidy(): void {
    if (!this.router.parseUrl(this.router.url).queryParamMap.has(TOUR_KEY)) return
    void this.router.navigate([], {
      queryParams: { [TOUR_KEY]: null },
      ...{ queryParamsHandling: 'merge', replaceUrl: true, scroll: 'manual' },
    })
  }

  /** What had the focus went away: the page has it, so that the keyboard goes on from there. */
  private focusPageIfLost(): void {
    afterNextRender(
      () => {
        this.owesFocus = false
        const { activeElement, body } = this.document
        if (activeElement !== null && activeElement !== body) return
        this.document.querySelector('main')?.focus({ preventScroll: true })
      },
      { injector: this.injector }
    )
  }
}
