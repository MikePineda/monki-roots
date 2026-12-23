import type { CachedSnapshot, SnapshotCache, SnapshotChange } from '../app/core/tree/snapshot_cache'

/** A device's saved trees in memory; share one between two stores to play a second visit. */
export class MemorySnapshotCache implements SnapshotCache {
  readonly entries = new Map<string, CachedSnapshot>()

  async read(slug: string): Promise<CachedSnapshot | null> {
    return this.entries.get(slug) ?? null
  }

  async save(entry: CachedSnapshot): Promise<void> {
    this.entries.set(entry.slug, entry)
  }

  async update(slug: string, change: SnapshotChange): Promise<void> {
    const next = change(this.entries.get(slug) ?? null)
    if (next !== null) this.entries.set(slug, next)
  }

  async delete(slug: string): Promise<void> {
    this.entries.delete(slug)
  }
}
