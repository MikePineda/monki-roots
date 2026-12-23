import { Injectable, inject } from '@angular/core'
import {
  SNAPSHOT_CACHE,
  type CachedSnapshot,
  type SavedPortraits,
  type SnapshotChange,
} from './snapshot_cache'

/**
 * The copies of the trees on this device, written one at a time per tree, so
 * no write is lost to another. A write that a lock overtakes leaves nothing:
 * each one knows how many times its tree had been locked when it was asked.
 */
@Injectable({ providedIn: 'root' })
export class SavedTrees {
  private readonly cache = inject(SNAPSHOT_CACHE)
  private readonly queues = new Map<string, Promise<void>>()
  private readonly locks = new Map<string, number>()
  /** `savedAt` of the last copy this tab wrote, to tell it from the ones of other tabs. */
  private readonly written = new Map<string, string>()

  read(slug: string): Promise<CachedSnapshot | null> {
    return this.cache.read(slug)
  }

  save(entry: CachedSnapshot): Promise<void> {
    const { slug, savedAt } = entry
    const locks = this.locks.get(slug)
    return this.enqueue(slug, async () => {
      if (locks !== this.locks.get(slug)) return
      this.written.set(slug, savedAt)
      await this.cache.save(entry)
    })
  }

  /** Changes the cutoff of the copy there is by then; without a copy it does nothing. */
  saveLegendCutoff(slug: string, legendCutoffYear: number): Promise<void> {
    return this.change(slug, (saved) => {
      if (saved === null || saved.legendCutoffYear === legendCutoffYear) return null
      return { ...saved, legendCutoffYear }
    })
  }

  /**
   * Keeps the index of the portraits with the tree it was read for, or takes it away. A
   * copy of another version stays as it is: the index is not about its people.
   */
  savePortraits(slug: string, version: string, portraits: SavedPortraits | null): Promise<void> {
    return this.change(slug, (saved) => {
      if (saved === null || versionOf(saved) !== version) return null
      const { portraits: before, ...tree } = saved
      if (isSame(before, portraits)) return null
      return portraits === null ? tree : { ...tree, portraits }
    })
  }

  /** The copy is of no use to this version of the app. */
  discard(slug: string): Promise<void> {
    return this.enqueue(slug, () => this.cache.delete(slug))
  }

  /** The tree was locked by this tab, which removes the copy. */
  locked(slug: string): Promise<void> {
    this.countLock(slug)
    return this.discard(slug)
  }

  /** The tab that locked the tree removes the copy; this one only what it wrote too late. */
  lockedElsewhere(slug: string): Promise<void> {
    this.countLock(slug)
    return this.enqueue(slug, async () => {
      const savedAt = this.written.get(slug)
      if (savedAt === undefined) return
      const left = await this.cache.read(slug)
      if (left?.savedAt === savedAt) await this.cache.delete(slug)
    })
  }

  /** Part of a record, on top of whatever any tab has written by then. */
  private change(slug: string, change: SnapshotChange): Promise<void> {
    const locks = this.locks.get(slug)
    return this.enqueue(slug, () =>
      this.cache.update(slug, (saved) => {
        const next = locks === this.locks.get(slug) ? change(saved) : null
        if (next !== null) this.written.set(slug, next.savedAt)
        return next
      })
    )
  }

  private countLock(slug: string): void {
    this.locks.set(slug, (this.locks.get(slug) ?? 0) + 1)
  }

  private enqueue(slug: string, write: () => Promise<void>): Promise<void> {
    const done = (this.queues.get(slug) ?? Promise.resolve()).then(write)
    // The cache never rejects; if it ever did, the next write must still run.
    this.queues.set(
      slug,
      done.catch(() => undefined)
    )
    return done
  }
}

/** As `TreeStore.version` says it. */
function versionOf({ etag, snapshot }: CachedSnapshot): string {
  return etag ?? snapshot.generatedAt
}

/** Without a change there is nothing to write: the record holds the whole tree. */
function isSame(before: SavedPortraits | undefined, now: SavedPortraits | null): boolean {
  if (before === undefined) return now === null || now.entries.length === 0
  return now !== null && now.etag !== null && now.etag === before.etag
}
