import { Injectable, inject } from '@angular/core'
import { SNAPSHOT_CACHE, type CachedSnapshot } from './snapshot_cache'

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
    return this.writeUnlessLocked(entry.slug, () => Promise.resolve(entry))
  }

  /** Changes the cutoff of the copy there is by then; without a copy it does nothing. */
  saveLegendCutoff(slug: string, legendCutoffYear: number): Promise<void> {
    return this.writeUnlessLocked(slug, async () => {
      const saved = await this.cache.read(slug)
      if (saved === null || saved.legendCutoffYear === legendCutoffYear) return null
      return { ...saved, legendCutoffYear }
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

  private writeUnlessLocked(
    slug: string,
    next: () => Promise<CachedSnapshot | null>
  ): Promise<void> {
    const locks = this.locks.get(slug)
    return this.enqueue(slug, async () => {
      const entry = await next()
      if (entry === null || locks !== this.locks.get(slug)) return
      this.written.set(slug, entry.savedAt)
      await this.cache.save(entry)
    })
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
