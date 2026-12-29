import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http'
import { Injectable, inject } from '@angular/core'
import { API_V1_PREFIX, DEVICE_KEY_HEADER } from '@monkiroots/shared'
import { firstValueFrom } from 'rxjs'
import { refusalOf, type Refusal } from '../../domain/visitor/refusal'

/** What the server answered, or why it did not do what was asked. */
export type Answered<T> = { ok: true; value: T } | { ok: false; refusal: Refusal }

type Write = 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/**
 * How long any of these requests may take. They carry a few lines of JSON: one that has
 * no answer by then never gets one, and ends as `offline`. Without it a request that
 * hangs would hold whatever waits for it, such as the turn of every tab to send an answer.
 */
export const REQUEST_LIMIT_MS = 30_000

/** What goes with a request beside its body. Neither is ever part of the address of a page. */
export interface Sent {
  /** The key of this device, for the routes of its links. It travels in a header only. */
  deviceKey?: string
  /** Of a list, from 1. */
  page?: number
}

/**
 * The one way the visitor services ask the server about a tree: the routes under
 * `/api/v1/trees/:slug`. No method rejects, retries, logs or keeps anything, none waits
 * longer than `REQUEST_LIMIT_MS`, and nothing
 * of an answer that is not a success goes further than its code (`refusalOf`): neither a
 * message, an address nor what was sent.
 */
@Injectable({ providedIn: 'root' })
export class TreeRequests {
  private readonly http = inject(HttpClient)

  read<T>(slug: string, route: string, sent: Sent = {}): Promise<Answered<T>> {
    return this.request<T>('GET', slug, route, null, sent)
  }

  /** `body` is `null` for a route that takes none, such as erasing a row. */
  write<T>(
    method: Write,
    slug: string,
    route: string,
    body: object | null,
    sent: Sent = {}
  ): Promise<Answered<T>> {
    return this.request<T>(method, slug, route, body, sent)
  }

  private async request<T>(
    method: 'GET' | Write,
    slug: string,
    route: string,
    body: object | null,
    { deviceKey, page }: Sent
  ): Promise<Answered<T>> {
    let headers = new HttpHeaders()
    // Every route that changes something takes JSON only, also those without a body:
    // it is what tells the server that the request comes from this app.
    if (method !== 'GET') headers = headers.set('Content-Type', 'application/json')
    if (deviceKey !== undefined) headers = headers.set(DEVICE_KEY_HEADER, deviceKey)
    try {
      const response = await firstValueFrom(
        this.http.request<T>(method, `${API_V1_PREFIX}/trees/${encodeURIComponent(slug)}${route}`, {
          ...{ body, headers, observe: 'response', responseType: 'json' },
          ...{ credentials: 'same-origin', cache: 'no-store', timeout: REQUEST_LIMIT_MS },
          ...(page !== undefined && { params: { page } }),
        })
      )
      return { ok: true, value: response.body as T }
    } catch (error) {
      if (!(error instanceof HttpErrorResponse)) return { ok: false, refusal: { kind: 'failed' } }
      const said: unknown = error.error
      const code =
        typeof said === 'object' && said !== null ? (said as { code?: unknown }).code : null
      const refusal = refusalOf(error.status, code, error.headers.get('Retry-After'))
      return { ok: false, refusal }
    }
  }
}
