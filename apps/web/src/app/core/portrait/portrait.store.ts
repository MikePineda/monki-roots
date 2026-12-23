import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core'
import type { SavedPortraits } from '../tree/snapshot_cache'
import { SavedTrees } from '../tree/saved_trees'
import { TreeStore } from '../tree/tree.store'
import { portraitImages, type PortraitImage } from '../../domain/portrait/portrait_images'
import { PortraitClient } from './portrait.client'

/** An index, and the tree on screen that it is about. */
interface KnownPortraits extends SavedPortraits {
  slug: string
  version: string
}

const NOBODY: ReadonlyMap<string, PortraitImage> = new Map()

/**
 * Who has a portrait in the tree on screen, and where it is. The index is read when the
 * server confirms the tree and kept with the saved copy, so both say the same offline and
 * go away together. The server decides who may be shown: without an answer the kept index
 * stands, but once it answers without an index there are no portraits, here or on the
 * device, until one is read. That is no error on screen.
 */
@Injectable({ providedIn: 'root' })
export class PortraitStore {
  private readonly trees = inject(TreeStore)
  private readonly client = inject(PortraitClient)
  private readonly saved = inject(SavedTrees)

  /** The last answer of the server. It counts only for its own tree and version. */
  private readonly answered = signal<KnownPortraits | null>(null)

  private readonly known = computed<KnownPortraits | null>(() => {
    const slug = this.trees.slug()
    const version = this.trees.version()
    if (slug === null || version === null) return null
    const answered = this.answered()
    if (answered?.slug === slug && answered.version === version) return answered
    const saved = this.trees.savedPortraits()
    return saved && { ...saved, slug, version }
  })

  private readonly images = computed(() => {
    const known = this.known()
    return known === null ? NOBODY : portraitImages(known.slug, known.entries)
  })

  constructor() {
    effect((onCleanup) => {
      const slug = this.trees.slug()
      const version = this.trees.version()
      const check = this.trees.check()
      if (slug === null || version === null) {
        this.answered.set(null)
        return
      }
      // The server has not said yet that this is the tree.
      if (check === 0) return
      const visit = new AbortController()
      onCleanup(() => visit.abort())
      untracked(() => void this.read(slug, version, visit.signal))
    })
  }

  /** The portrait of a person, `undefined` when the index has none. Reads signals. */
  of(personId: string): PortraitImage | undefined {
    return this.images().get(personId)
  }

  private async read(slug: string, version: string, signal: AbortSignal): Promise<void> {
    const result = await this.client.fetch(slug, this.known()?.etag ?? null, signal)
    // Closed or replaced meanwhile, also when the effect has not run again yet.
    if (signal.aborted || slug !== this.trees.slug() || version !== this.trees.version()) return
    switch (result.kind) {
      case 'fresh': {
        const { entries, etag } = result
        this.answered.set({ slug, version, entries, etag })
        return this.saved.savePortraits(slug, version, { entries, etag })
      }
      case 'none':
        this.answered.set({ slug, version, entries: [], etag: null })
        return this.saved.savePortraits(slug, version, null)
      case 'not_modified':
      case 'offline':
        // What is kept, if anything, still stands.
        return
    }
  }
}
