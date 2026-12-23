import { Location } from '@angular/common'
import { Injectable, inject } from '@angular/core'
import { Router } from '@angular/router'

/** Its place in `history.state`, beside what the router keeps there. */
const KEY = 'searchText'

/** For a link that opens a search with its text already there: the `state` of a navigation. */
export function entryTextState(text: string): Record<string, string> {
  return { [KEY]: text }
}

/**
 * A text that belongs to one entry of the history. Going back finds it, and
 * no address, server log or shared link ever has it.
 */
@Injectable({ providedIn: 'root' })
export class EntryText {
  private readonly location = inject(Location)
  private readonly router = inject(Router)

  /** The text of the entry on screen; none after a reload, which the browser would keep. */
  read(): string {
    const navigation = this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation()
    if (!navigation?.previousNavigation) return ''
    const text = this.state()[KEY]
    return typeof text === 'string' ? text : ''
  }

  /** Without a navigation: the address and the page stay as they are. */
  write(text: string): void {
    const { [KEY]: before, ...state } = this.state()
    if ((before ?? '') === text) return
    this.location.replaceState(
      this.location.path(),
      '',
      text === '' ? state : { ...state, [KEY]: text }
    )
  }

  private state(): Record<string, unknown> {
    return (this.location.getState() ?? {}) as Record<string, unknown>
  }
}
