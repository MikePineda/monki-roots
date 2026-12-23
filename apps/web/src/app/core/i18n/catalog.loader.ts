import { Injectable } from '@angular/core'
import type { Translation, TranslocoLoader } from '@jsverse/transloco'

/** Loads /i18n/{language}.json (public/i18n), served with no-cache by the API. */
@Injectable({ providedIn: 'root' })
export class CatalogLoader implements TranslocoLoader {
  async getTranslation(language: string): Promise<Translation> {
    const response = await fetch(`/i18n/${language}.json`)
    if (!response.ok) {
      throw new Error(`Could not load the "${language}" catalog (${response.status})`)
    }
    return (await response.json()) as Translation
  }
}
