import { DOCUMENT, Location } from '@angular/common'
import { Injectable, inject } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { NavigationEnd, Router, type Navigation } from '@angular/router'
import { treePath } from '../../domain/address/tree_path'
import { CLOCK } from '../clock'

/** Its place in `history.state`, beside what the router keeps there. */
const KEY = 'searchText'
/** When it was typed, in milliseconds: what is older than the closing of its tree is void. */
const TYPED_AT = 'searchTextAt'

/** sessionStorage key of the moment when this tab last closed a tree. */
export const closedAtStorageKey = (path: string) => `monkiroots:closed:${path}`

/** For a link that opens a search with its text already there: the `state` of a navigation. */
export function entryTextState(text: string): Record<string, string> {
  return { [KEY]: text }
}

/**
 * A text that belongs to one entry of the history. Going back finds it, and
 * no address, server log or shared link ever has it. Closing its tree voids
 * it: a page can only rewrite the entry it is on, so the entries behind are
 * emptied when somebody goes back to them, and never read before that.
 */
@Injectable({ providedIn: 'root' })
export class EntryText {
  private readonly location = inject(Location)
  private readonly router = inject(Router)
  private readonly clock = inject(CLOCK)
  private readonly window = inject(DOCUMENT).defaultView
  /** By the path of the tree; also in `sessionStorage`, which a reload keeps. */
  private readonly closedAt = new Map<string, number>()

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationEnd) this.tidy()
    })
  }

  /** The text of the entry on screen; none after a reload, which the browser would keep. */
  read(): string {
    if (!this.navigation()?.previousNavigation || this.isVoid()) return ''
    const text = this.state()[KEY]
    return typeof text === 'string' ? text : ''
  }

  /** The entry has a text, also where `read` gives none back: loading the page again would lose it. */
  isHeld(): boolean {
    return (this.state()[KEY] ?? '') !== ''
  }

  /** Without a navigation: the address and the page stay as they are. */
  write(text: string): void {
    if ((this.state()[KEY] ?? '') !== text) this.replace(text)
  }

  /** The tree was closed: nothing typed in it is given back, here or in the entries behind. */
  forget(slug: string): void {
    const path = treePath(slug)
    const now = this.clock().getTime()
    this.closedAt.set(path, now)
    try {
      this.window?.sessionStorage.setItem(closedAtStorageKey(path), String(now))
    } catch {
      // Storage blocked: it is known until the next reload, which reads no text anyway.
    }
    if (this.pathOfTree() === path) this.write('')
  }

  /** Empties an entry with a void text, and dates the text that a link brought. */
  private tidy(): void {
    const { [KEY]: text, [TYPED_AT]: typedAt } = this.state()
    if (typeof text !== 'string') return
    if (this.isVoid()) this.replace('')
    else if (typedAt === undefined) this.replace(text)
  }

  private isVoid(): boolean {
    const closedAt = this.lastClosing()
    if (closedAt === null) return false
    const typedAt = this.state()[TYPED_AT]
    if (typeof typedAt === 'number') return typedAt <= closedAt
    // Without a date it is a link followed right now, or an entry of who knows when.
    return this.navigation()?.trigger !== 'imperative'
  }

  private lastClosing(): number | null {
    const path = this.pathOfTree()
    if (path === null) return null
    const known = this.closedAt.get(path)
    if (known !== undefined) return known
    try {
      const saved = this.window?.sessionStorage.getItem(closedAtStorageKey(path))
      return saved ? Number(saved) : null
    } catch {
      return null
    }
  }

  /** `/t/:slug` of the entry on screen, as `treePath` writes it. */
  private pathOfTree(): string | null {
    return /^\/t\/[^/?#]+/.exec(this.location.path())?.[0] ?? null
  }

  private navigation(): Navigation | null {
    return this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation()
  }

  private replace(text: string): void {
    const state = { ...this.state() }
    delete state[KEY]
    delete state[TYPED_AT]
    this.location.replaceState(
      this.location.path(),
      '',
      text === '' ? state : { ...state, [KEY]: text, [TYPED_AT]: this.clock().getTime() }
    )
  }

  private state(): Record<string, unknown> {
    return (this.location.getState() ?? {}) as Record<string, unknown>
  }
}
