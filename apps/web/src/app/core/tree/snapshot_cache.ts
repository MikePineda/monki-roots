import { InjectionToken } from '@angular/core'
import type { TreeSnapshot } from '@monkiroots/shared'
import { IndexedDbSnapshotCache } from './indexed_db_snapshot_cache'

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
}

/** Trees kept on this device. No method ever rejects: without storage there is just no cache. */
export interface SnapshotCache {
  read(slug: string): Promise<CachedSnapshot | null>
  save(entry: CachedSnapshot): Promise<void>
  delete(slug: string): Promise<void>
}

export const SNAPSHOT_CACHE = new InjectionToken<SnapshotCache>('SNAPSHOT_CACHE', {
  providedIn: 'root',
  factory: () => new IndexedDbSnapshotCache(),
})
