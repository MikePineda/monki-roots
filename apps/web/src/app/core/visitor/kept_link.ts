import { Location } from '@angular/common'
import { Injectable, inject, provideAppInitializer, type EnvironmentProviders } from '@angular/core'
import { readEntryLink, type EntryLink } from '../../domain/invitation/entry_link'

/**
 * The personal link this page came in by, with the tree it opens, in the memory of the
 * page and nowhere else: no storage, no log, no other address. It is read from the
 * address at the start of the app (`provideLinkAtStart`), before any navigation can drop the
 * fragment it is in, and again whenever somebody asks for it: a link in the address is
 * the newest there is and replaces one that was kept.
 *
 * It belongs to one tree and is given for that tree only. It is forgotten when it let
 * somebody in, when the server refused it, and when its tree is locked or gone on this
 * device (`TreeGate`). A reload forgets it too, and the link itself still opens.
 */
@Injectable({ providedIn: 'root' })
export class KeptLink {
  private readonly location = inject(Location)
  private kept: EntryLink | null = null

  /** Takes the link of the address on screen, when it has one. Sends nothing. */
  read(): void {
    this.kept = readEntryLink(this.location.path(true)) ?? this.kept
  }

  /** The secret that opens this tree, or `null`: the link of another tree opens nothing here. */
  of(slug: string): string | null {
    this.read()
    return this.kept?.slug === slug ? this.kept.secret : null
  }

  /** Whatever link of this tree the page has is of no use any more. */
  forget(slug: string): void {
    if (this.kept?.slug === slug) this.kept = null
  }
}

/**
 * For the start of the app, the earliest moment it owns: the address is read before the
 * first navigation, since a redirect or a change of the query drops the fragment a link
 * is in and the page would have nothing left to come in by.
 */
export function provideLinkAtStart(): EnvironmentProviders {
  return provideAppInitializer(() => inject(KeptLink).read())
}
