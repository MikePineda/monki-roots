import {
  type ApplicationConfig,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideEnvironmentInitializer,
  provideZonelessChangeDetection,
} from '@angular/core'
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router'
import { provideServiceWorker } from '@angular/service-worker'
import { appRoutes } from './app.routes'
import { NewBuild } from './core/app_update/new_build'
import { provideI18n } from './core/i18n/i18n.providers'
import { provideLinkAtStart } from './core/visitor/kept_link'
import { provideLivingLinkSweep } from './core/visitor/living_link_store'
import { StageSteps } from './shared/ui/stage-frame/stage-steps'

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    // Before the router: it has to hear of a step back first.
    provideEnvironmentInitializer(() => void inject(StageSteps)),
    provideRouter(
      appRoutes(isDevMode()),
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })
    ),
    provideI18n(),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    provideAppInitializer(() => inject(NewBuild).watch()),
    provideLinkAtStart(),
    provideLivingLinkSweep(),
  ],
}
