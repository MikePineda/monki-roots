import {
  DOCUMENT,
  Injectable,
  inject,
  provideAppInitializer,
  type EnvironmentProviders,
} from '@angular/core'
import {
  readLivingLinkRecord,
  writeLivingLinkRecord,
  type LivingLinkRecord,
} from '../../domain/invitation/living_link_record'
import { CLOCK } from '../clock'

const PREFIX = 'monkiroots:living-link:'

/** localStorage key of the link this device gives to the family of a tree. */
export const livingLinkKey = (slug: string) => `${PREFIX}${slug}`

/**
 * The one link this device gives, one for each tree, with its secret: only the answer that
 * made a link has it, so without this a reload would make another. It is kept in
 * `localStorage`, and in the memory of the page when the storage is refused or full.
 *
 * It never outlives the visit it is of. `TreeGate` forgets it when the tree is locked here or
 * in another tab, found locked or gone, or entered by another link; `InvitationLinks` when it
 * is withdrawn or listed as anything but open; and once its day came it is dropped here, at
 * the next start of the app at the latest, whatever tree that start is for.
 * Nobody shows it before the server says that it is open (`LivingLink`).
 *
 * It asks for nothing but the clock, so that the gate can forget a link that no page of this
 * visit ever asked for.
 */
@Injectable({ providedIn: 'root' })
export class LivingLinkStore {
  private readonly window = inject(DOCUMENT).defaultView
  private readonly clock = inject(CLOCK)
  /** Only what the storage did not take. */
  private readonly unsaved = new Map<string, string>()
  private readonly forgotten = new Map<string, number>()

  /** `null` when there is none. One whose day came, or that is no link, is deleted. */
  read(slug: string): LivingLinkRecord | null {
    const text = this.unsaved.get(slug) ?? this.saved(slug)
    const link = readLivingLinkRecord(text, this.clock())
    if (link === null && text !== null) this.drop(slug)
    return link
  }

  write(slug: string, link: LivingLinkRecord): void {
    // Whatever was there is older, also when the storage takes nothing more.
    this.drop(slug)
    const text = writeLivingLinkRecord(link)
    try {
      const storage = this.window?.localStorage
      if (storage === undefined) throw new Error('No storage')
      storage.setItem(livingLinkKey(slug), text)
    } catch {
      this.unsaved.set(slug, text)
    }
  }

  /** Whichever link of this tree there is or, with an `id`, that one only. */
  forget(slug: string, id?: number): void {
    if (id !== undefined && this.read(slug)?.id !== id) return
    this.forgotten.set(slug, this.timesForgotten(slug) + 1)
    this.drop(slug)
  }

  /**
   * Grows each time a link of this tree is forgotten: one that was asked for before and
   * arrives after is of whoever was inside then, and is not stored.
   */
  timesForgotten(slug: string): number {
    return this.forgotten.get(slug) ?? 0
  }

  /** Drops every stored link whose day came, of whatever tree. */
  sweep(): void {
    try {
      const keys = Object.keys(this.window?.localStorage ?? {})
      for (const key of keys) if (key.startsWith(PREFIX)) this.read(key.slice(PREFIX.length))
    } catch {
      // Storage blocked: nothing was saved.
    }
  }

  private drop(slug: string): void {
    this.unsaved.delete(slug)
    try {
      this.window?.localStorage.removeItem(livingLinkKey(slug))
    } catch {
      // Storage blocked: nothing was saved.
    }
  }

  private saved(slug: string): string | null {
    try {
      return this.window?.localStorage.getItem(livingLinkKey(slug)) ?? null
    } catch {
      return null
    }
  }
}

/**
 * For the start of the app: a link of a tree that nobody opens again would stay stored for
 * ever. It looks at the names of a few keys and reads its own, and asks nobody anything.
 */
export function provideLivingLinkSweep(): EnvironmentProviders {
  return provideAppInitializer(() => inject(LivingLinkStore).sweep())
}
