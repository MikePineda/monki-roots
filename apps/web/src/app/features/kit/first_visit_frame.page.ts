import { ChangeDetectionStrategy, Component } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PreferencesComponent } from '../../layouts/preferences/preferences'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtColumnsComponent } from '../../shared/ui/columns/columns.component'
import { RtFirstVisitFrameComponent } from '../../shared/ui/first-visit-frame/first-visit-frame.component'
import { RtFirstVisitLanguageDirective } from '../../shared/ui/first-visit-frame/first-visit-language.directive'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtPanelComponent } from '../../shared/ui/panel/panel.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/**
 * `rt-first-visit-frame` around a question whose answers are two lists: one column on a
 * phone, two cards side by side on a desktop (`/__kit/first-visit-frame`, development only).
 * Theme and language stand where the language of the first visit does.
 */
@Component({
  selector: 'app-kit-first-visit-frame',
  imports: [
    PreferencesComponent,
    RouterLink,
    RtButtonComponent,
    RtColumnsComponent,
    RtFirstVisitFrameComponent,
    RtFirstVisitLanguageDirective,
    RtListComponent,
    RtListRowComponent,
    RtPanelComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-first-visit-frame>
      <rt-stack rtFirstVisitName gap="none" data-testid="kitLayout.firstVisit.name">
        <p rtText="caption">{{ 'kitLayout.firstVisit.tree' | transloco }}</p>
        <p rtText="name">{{ family }}</p>
      </rt-stack>
      <ng-template rtFirstVisitLanguage>
        <app-preferences scope="shell" />
      </ng-template>
      <rt-stack data-testid="kitLayout.firstVisit.page">
        <h1 rtText="display">{{ 'kitLayout.firstVisit.title' | transloco }}</h1>
        <p rtText="body" rtTextTone="secondary">{{ 'kitLayout.firstVisit.lead' | transloco }}</p>
        <rt-columns data-testid="kitLayout.firstVisit.lists" gap="cards">
          @for (list of lists; track list.heading) {
            <rt-panel [heading]="'kitLayout.firstVisit.' + list.heading | transloco">
              <ul rt-list>
                @for (person of list.people; track person) {
                  <li><a rt-list-row routerLink="/__kit" kind="person" [heading]="person"></a></li>
                }
              </ul>
            </rt-panel>
          }
        </rt-columns>
        <a rt-button routerLink="/__kit">{{ 'kitLayout.back' | transloco }}</a>
      </rt-stack>
    </rt-first-visit-frame>
  `,
})
export default class FirstVisitFramePage {
  /** Nobody: an invented family, as everywhere in the kit. */
  protected readonly family = 'Montefrío'
  protected readonly lists = [
    { heading: 'living', people: ['Aldara Montefrío de Monteniebla', 'Ginés Montefrío'] },
    { heading: 'grandparents', people: ['Benigno Montefrío', 'Orsavio de Monteniebla'] },
  ]
}
