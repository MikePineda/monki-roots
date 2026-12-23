import { Injectable } from '@angular/core'
import { API_PREFIX, type TreeSnapshot } from '@monkiroots/shared'

export type SnapshotResult =
  | { kind: 'fresh'; snapshot: TreeSnapshot; etag: string | null }
  /** The tree of the given ETag is still the current one. */
  | { kind: 'not_modified' }
  /** Locked, unknown or empty: this device may not see the tree. */
  | { kind: 'locked' }
  | { kind: 'offline' }
  | { kind: 'failed' }

/** Angular's service worker answers this instead of failing when there is no network. */
const GATEWAY_TIMEOUT = 504

/** Reads `GET /api/v1/trees/:slug/snapshot`, once: it never retries. */
@Injectable({ providedIn: 'root' })
export class SnapshotClient {
  /** Never rejects. Pass the ETag only of a tree that is at hand. */
  async fetch(slug: string, etag: string | null, signal?: AbortSignal): Promise<SnapshotResult> {
    let response: Response
    try {
      response = await fetch(`${API_PREFIX}/v1/trees/${encodeURIComponent(slug)}/snapshot`, {
        headers: etag === null ? {} : { 'If-None-Match': etag },
        credentials: 'same-origin',
        // The browser's own cache would keep a copy that a lock cannot wipe.
        cache: 'no-store',
        signal,
      })
    } catch {
      return { kind: 'offline' }
    }
    if (response.status === 404) return { kind: 'locked' }
    if (response.status === 304 && etag !== null) return { kind: 'not_modified' }
    if (response.status === GATEWAY_TIMEOUT) return { kind: 'offline' }
    if (response.status !== 200) return { kind: 'failed' }
    try {
      const snapshot = (await response.json()) as TreeSnapshot
      return { kind: 'fresh', snapshot, etag: response.headers.get('ETag') }
    } catch {
      return { kind: 'failed' }
    }
  }
}
