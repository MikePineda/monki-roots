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
 * It belongs to one tree and is given for that tree only. It is forgotten when its tree is
 * locked or gone on this device (`TreeGate`). One that let somebody in, or that the server
 * refused for good, is spent: the page remembers that, so the entry of the history that
 * still has it gives no link when somebody goes back to it (`LinkEntry` cleans it then). A
 * reload forgets all of this, and the link itself still opens.
 */
@Injectable({ providedIn: 'root' })
export class KeptLink {
  private readonly location = inject(Location)
  private kept: EntryLink | null = null
  /** The links of this page that are of no more use, each with its tree. */
  private readonly spent = new Set<string>()

  /** Takes the link of the address on screen, when it has one that is not spent. Sends nothing. */
  read(): void {
    const address = this.location.path(true)
    if (!this.isSpentIn(address)) this.kept = readEntryLink(address) ?? this.kept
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

  /** This link was used, or never opens: it is no link again while the page lives. */
  spend(link: EntryLink): void {
    this.spent.add(spentKey(link))
    if (this.kept !== null && this.spent.has(spentKey(this.kept))) this.kept = null
  }

  /** Whether an address (path, query and fragment) has a link that is spent. */
  isSpentIn(address: string): boolean {
    const link = readEntryLink(address)
    return link !== null && this.spent.has(spentKey(link))
  }
}

/** A slug has no space, and neither has a secret. */
function spentKey({ slug, secret }: EntryLink): string {
  return `${slug} ${secret}`
}

/**
 * For the start of the app, the earliest moment it owns: the address is read before the
 * first navigation, since a redirect or a change of the query drops the fragment a link
 * is in and the page would have nothing left to come in by.
 */
export function provideLinkAtStart(): EnvironmentProviders {
  return provideAppInitializer(() => inject(KeptLink).read())
}
