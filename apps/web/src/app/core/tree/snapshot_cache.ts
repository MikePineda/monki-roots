import { InjectionToken } from '@angular/core'
import type { PortraitEntry, TreeSnapshot } from '@monkiroots/shared'
import { IndexedDbSnapshotCache } from './indexed_db_snapshot_cache'

/** Who has a portrait, as the server said it for the tree it is kept with. No image is. */
export interface SavedPortraits {
  etag: string | null
  entries: PortraitEntry[]
}

export interface CachedSnapshot {
  slug: string
  /** `null` when the server sent none: the next visit downloads the tree again. */
  etag: string | null
  /** Wire format of `snapshot`. */
  version: number
  /** ISO 8601. */
  savedAt: string
  snapshot: TreeSnapshot
  /** The tree's own cutoff, which the snapshot does not carry; missing until the API tells it. */
  legendCutoffYear?: number
  /** In this record so that whatever erases the tree erases it too. */
  portraits?: SavedPortraits
}

export type SnapshotChange = (saved: CachedSnapshot | null) => CachedSnapshot | null

/** Trees kept on this device. No method ever rejects: without storage there is just no cache. */
export interface SnapshotCache {
  read(slug: string): Promise<CachedSnapshot | null>
  save(entry: CachedSnapshot): Promise<void>
  /**
   * Reads the record and writes what `change` makes of it as one step, so nothing that
   * another tab writes comes in between. `change` gives `null` to leave it as it is.
   */
  update(slug: string, change: SnapshotChange): Promise<void>
  delete(slug: string): Promise<void>
}

export const SNAPSHOT_CACHE = new InjectionToken<SnapshotCache>('SNAPSHOT_CACHE', {
  providedIn: 'root',
  factory: () => new IndexedDbSnapshotCache(),
})
