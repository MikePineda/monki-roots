import {
  type EnvironmentProviders,
  inject,
  isDevMode,
  makeEnvironmentProviders,
  provideAppInitializer,
} from '@angular/core'
import { TranslocoService, provideTransloco, provideTranslocoTranspiler } from '@jsverse/transloco'
import { firstValueFrom } from 'rxjs'
import { DEFAULT_LANGUAGE, LANGUAGES } from '../../domain/language'
import { CatalogLoader } from './catalog.loader'
import { LanguageService } from './language.service'
import { SinglePassTranspiler } from './single_pass_transpiler'

/**
 * Transloco with the active catalog loaded before the first screen, so
 * nothing renders raw keys.
 */
export function provideI18n(): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideTransloco({
      config: {
        availableLangs: [...LANGUAGES],
        defaultLang: DEFAULT_LANGUAGE,
        fallbackLang: DEFAULT_LANGUAGE,
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
      },
      loader: CatalogLoader,
    }),
    // After `provideTransloco`, which brings one that reads names as templates.
    provideTranslocoTranspiler(SinglePassTranspiler),
    provideAppInitializer(async () => {
      const language = inject(LanguageService).language()
      await firstValueFrom(inject(TranslocoService).load(language))
    }),
  ])
}
