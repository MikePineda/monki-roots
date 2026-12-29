import type { ModuleWithProviders } from '@angular/core'
import {
  TranslocoTestingModule,
  provideTranslocoMissingHandler,
  provideTranslocoTranspiler,
  type TranslocoMissingHandler,
} from '@jsverse/transloco'
import en from '../../public/i18n/en.json'
import es from '../../public/i18n/es.json'
import { SinglePassTranspiler } from '../app/core/i18n/single_pass_transpiler'
import { DEFAULT_LANGUAGE, LANGUAGES } from '../app/domain/language'

/** A key no catalog has fails the spec instead of rendering as raw text. */
class FailOnMissingKey implements TranslocoMissingHandler {
  handle(key: string): never {
    throw new Error(`Missing translation for "${key}"`)
  }
}

type Catalog = typeof es

/**
 * Transloco with the real catalogs, loaded before the first render: `imports: [i18nTesting()]`.
 * A spec that has to find where some words end up on a page can put marks in their place
 * with `marked`, which gets a copy of each catalog to change.
 */
export function i18nTesting(
  marked?: (catalog: Catalog) => void
): ModuleWithProviders<TranslocoTestingModule> {
  const copy = (catalog: Catalog): Catalog => {
    if (marked === undefined) return catalog
    const own = structuredClone(catalog)
    marked(own)
    return own
  }
  const testing = TranslocoTestingModule.forRoot({
    langs: { es: copy(es), en: copy(en as Catalog) },
    translocoConfig: {
      availableLangs: [...LANGUAGES],
      defaultLang: DEFAULT_LANGUAGE,
      reRenderOnLangChange: true,
    },
    preloadLangs: true,
  })
  return {
    ngModule: testing.ngModule,
    providers: [
      ...(testing.providers ?? []),
      provideTranslocoMissingHandler(FailOnMissingKey),
      // The one of the app: no spec may pass on Transloco's own.
      provideTranslocoTranspiler(SinglePassTranspiler),
    ],
  }
}
