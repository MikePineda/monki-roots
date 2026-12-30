import { ChangeDetectionStrategy, Component } from '@angular/core'
import { RouterOutlet } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { RtFirstVisitFrameComponent } from '../../shared/ui/first-visit-frame/first-visit-frame.component'
import { RtFirstVisitLanguageDirective } from '../../shared/ui/first-visit-frame/first-visit-language.directive'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { NewBuildNotice } from '../new_build/new_build_notice'
import { PreferencesComponent } from '../preferences/preferences'

/**
 * Frame of the pages outside a tree: the name of the app, and the theme and the language
 * where the frame of the first visit puts them. No navigation: there is no tree to go around.
 */
@Component({
  selector: 'app-shell',
  imports: [
    NewBuildNotice,
    PreferencesComponent,
    RouterOutlet,
    RtFirstVisitFrameComponent,
    RtFirstVisitLanguageDirective,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-first-visit-frame>
      <ng-template rtFirstVisitLanguage>
        <app-preferences scope="shell" />
      </ng-template>
      <rt-stack gap="md">
        <!-- On a phone the frame has no banner: the page names the app itself. -->
        <h1 rtText="display">{{ 'app.name' | transloco }}</h1>
        <router-outlet />
      </rt-stack>
      <app-new-build-notice rtFirstVisitNews />
    </rt-first-visit-frame>
  `,
})
export default class ShellLayout {}
