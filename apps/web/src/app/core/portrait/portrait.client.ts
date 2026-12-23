import { Injectable } from '@angular/core'
import { API_V1_PREFIX, type PortraitEntry } from '@monkiroots/shared'
import { readPortraitEntries } from '../../domain/portrait/portrait_entries'

export type PortraitIndexResult =
  | { kind: 'fresh'; entries: PortraitEntry[]; etag: string | null }
  /** The index of the given ETag is still the current one. */
  | { kind: 'not_modified' }
  /** The server answered, and gave no index: a refusal, an error, or something else. */
  | { kind: 'none' }
  /** There was no answer. */
  | { kind: 'offline' }

/** Angular's service worker answers this instead of failing when there is no network. */
const GATEWAY_TIMEOUT = 504

/** Reads `GET /api/v1/trees/:slug/portraits`, once: it never retries. */
@Injectable({ providedIn: 'root' })
export class PortraitClient {
  /** Never rejects. Pass the ETag only of an index that is at hand. */
  async fetch(
    slug: string,
    etag: string | null,
    signal?: AbortSignal
  ): Promise<PortraitIndexResult> {
    let response: Response
    let body: string
    try {
      response = await fetch(`${API_V1_PREFIX}/trees/${encodeURIComponent(slug)}/portraits`, {
        headers: etag === null ? {} : { 'If-None-Match': etag },
        credentials: 'same-origin',
        // It is kept with the tree, where closing the tree erases it.
        cache: 'no-store',
        signal,
      })
      // The connection can still be lost here.
      body = await response.text()
    } catch {
      return { kind: 'offline' }
    }
    if (response.status === 304 && etag !== null) return { kind: 'not_modified' }
    if (isOfServiceWorker(response)) return { kind: 'offline' }
    if (response.status !== 200) return { kind: 'none' }
    const entries = readPortraitEntries(parsed(body))
    if (entries === null) return { kind: 'none' }
    return { kind: 'fresh', entries, etag: response.headers.get('ETag') }
  }
}

/** A gateway that answers 504 itself says when; the service worker makes one without a date. */
function isOfServiceWorker({ status, headers }: Response): boolean {
  return status === GATEWAY_TIMEOUT && !headers.has('Date')
}

function parsed(body: string): unknown {
  try {
    return JSON.parse(body)
  } catch {
    return null
  }
}
