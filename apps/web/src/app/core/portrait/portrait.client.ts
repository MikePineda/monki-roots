import { Injectable } from '@angular/core'
import { API_V1_PREFIX, type PortraitEntry } from '@monkiroots/shared'
import { readPortraitEntries } from '../../domain/portrait/portrait_entries'

export type PortraitIndexResult =
  | { kind: 'fresh'; entries: PortraitEntry[]; etag: string | null }
  /** The index of the given ETag is still the current one. */
  | { kind: 'not_modified' }
  /** This device may see no portrait of the tree. */
  | { kind: 'none' }
  /** No answer, or one that says nothing. */
  | { kind: 'failed' }

/** Reads `GET /api/v1/trees/:slug/portraits`, once: it never retries. */
@Injectable({ providedIn: 'root' })
export class PortraitClient {
  /** Never rejects. Pass the ETag only of an index that is at hand. */
  async fetch(
    slug: string,
    etag: string | null,
    signal?: AbortSignal
  ): Promise<PortraitIndexResult> {
    try {
      const response = await fetch(`${API_V1_PREFIX}/trees/${encodeURIComponent(slug)}/portraits`, {
        headers: etag === null ? {} : { 'If-None-Match': etag },
        credentials: 'same-origin',
        // It is kept with the tree, where closing the tree erases it.
        cache: 'no-store',
        signal,
      })
      if (response.status === 404) return { kind: 'none' }
      if (response.status === 304 && etag !== null) return { kind: 'not_modified' }
      if (response.status !== 200) return { kind: 'failed' }
      const entries = readPortraitEntries(await response.json())
      if (entries === null) return { kind: 'failed' }
      return { kind: 'fresh', entries, etag: response.headers.get('ETag') }
    } catch {
      return { kind: 'failed' }
    }
  }
}
