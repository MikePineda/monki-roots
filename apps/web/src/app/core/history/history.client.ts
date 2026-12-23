import { Injectable } from '@angular/core'
import type { HistoryEvent } from '../../domain/history/history_event'
import type { Language } from '../../domain/language'

/**
 * The history catalog of a language (public/content/history), downloaded when
 * a screen first asks for it. The browser checks for a newer one every time
 * the app starts, as it does with the texts of the app.
 */
@Injectable({ providedIn: 'root' })
export class HistoryClient {
  private readonly catalogs = new Map<Language, Promise<HistoryEvent[]>>()

  /** Rejects when it cannot be downloaded; the next call tries again. */
  events(language: Language): Promise<HistoryEvent[]> {
    const known = this.catalogs.get(language)
    if (known) return known
    const catalog = download(language)
    this.catalogs.set(language, catalog)
    catalog.catch(() => this.catalogs.delete(language))
    return catalog
  }
}

async function download(language: Language): Promise<HistoryEvent[]> {
  const response = await fetch(`/content/history/${language}.json`, { cache: 'no-cache' })
  if (!response.ok) {
    throw new Error(`Could not load the "${language}" history catalog (${response.status})`)
  }
  return (await response.json()) as HistoryEvent[]
}
