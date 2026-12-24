import { DOCUMENT, DestroyRef, Injectable, inject } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { NavigationEnd, Router } from '@angular/router'
import { StageSteps } from './stage-steps'

/** Marks, in `history.state`, the entry that the whole screen adds. */
export const STAGE_ENTRY = 'wholeStage'

/**
 * How long a "back" of the browser may take to arrive once it has ended the real full
 * screen, which some browsers do first. Going back by oneself meanwhile would be two steps.
 */
const GRACE_MS = 200

/**
 * The entry that the whole screen has in the history, so that "back" leaves the mode and not
 * the page. There is one at most, with the address of the page. It is taken away again when
 * the mode ends in any other way, and the page keeps the address it had at that moment.
 *
 * The router never hears of any of this: it would go to the address from before the mode.
 */
@Injectable()
export class StageEntry {
  private readonly window = inject(DOCUMENT).defaultView!
  private readonly history = this.window.history

  /** The page under the mode, by the number that the router gave it. */
  private under: unknown
  private isIn = false
  private isWanted = false
  private grace: ReturnType<typeof setTimeout> | undefined
  /** What the page is left with, from the moment it is asked to go back until it has. */
  private leaving: (() => void) | null = null
  private whenBack: () => void = () => undefined
  private leftByBack: () => void = () => undefined
  /** Leaves the page as the mode has it now: after going back it is too late to ask. */
  private carryOver: () => void = () => undefined

  constructor() {
    const stop = inject(StageSteps).listen((event) => this.moved(event))
    const destroyed = inject(DestroyRef)
    destroyed.onDestroy(() => {
      clearTimeout(this.grace)
      this.isIn = this.isWanted = false
      this.leftByBack = () => undefined
      // Still on its way back: the router must not hear of it either.
      if (this.leaving === null) stop()
      else this.whenBack = stop
    })
    // A choice made in the mode replaces the state of its entry.
    inject(Router)
      .events.pipe(takeUntilDestroyed(destroyed))
      .subscribe((event) => {
        if (event instanceof NavigationEnd && this.isIn) this.mark()
      })
  }

  /** The page was loaded again, or came back, on an entry of the mode: it starts outside. */
  tidy(): void {
    if (this.isMarked(this.history.state)) this.stepBack()
  }

  enter(leftByBack: () => void): void {
    this.leftByBack = leftByBack
    this.isWanted = true
    clearTimeout(this.grace)
    if (!this.isIn && this.leaving === null) this.add()
  }

  /** The browser ended the real full screen, and may be on its way back already. */
  leaveUnlessGoingBack(): void {
    this.isWanted = false
    clearTimeout(this.grace)
    this.grace = setTimeout(() => this.leave(), GRACE_MS)
  }

  leave(): void {
    this.isWanted = false
    if (!this.isIn) return
    this.isIn = false
    this.stepBack()
  }

  private add(): void {
    this.isIn = true
    this.under = this.history.state?.navigationId
    this.history.pushState({ ...this.history.state, [STAGE_ENTRY]: true }, '')
    this.carryOver = this.asItIs()
  }

  private mark(): void {
    this.history.replaceState({ ...this.history.state, [STAGE_ENTRY]: true }, '')
    this.carryOver = this.asItIs()
  }

  private isMarked(state: unknown): boolean {
    return typeof state === 'object' && state !== null && STAGE_ENTRY in state
  }

  private stepBack(): void {
    this.leaving = this.asItIs()
    this.history.back()
  }

  /** Gives another entry the address and the state that this one has now. */
  private asItIs(): () => void {
    const state = { ...(this.history.state as Record<string, unknown> | null) }
    delete state[STAGE_ENTRY]
    const url = this.window.location.href
    return () => this.history.replaceState(state, '', url)
  }

  /** Whether the step was one of the mode. */
  private moved({ state }: PopStateEvent): boolean {
    if (this.leaving !== null) {
      this.leaving()
      this.leaving = null
      if (this.isWanted) this.add()
      this.whenBack()
      return true
    }
    if (this.isIn) {
      this.isIn = this.isWanted = false
      // Only one step back is the page under the mode; farther away the router takes over.
      const isUnder = (state as { navigationId?: unknown } | null)?.navigationId === this.under
      if (isUnder) this.carryOver()
      this.leftByBack()
      return isUnder
    }
    // Forwards, to an entry of a mode that is over.
    if (!this.isMarked(state)) return false
    this.leaving = () => undefined
    this.history.back()
    return true
  }
}
