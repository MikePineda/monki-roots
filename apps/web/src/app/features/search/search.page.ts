import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeStore } from '../../core/tree/tree.store'
import { PersonList } from '../../layouts/people/person_list'
import { ViewerChoice } from '../../layouts/people/viewer_choice'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { PersonFinder } from './person_finder'
import { SurnameChips } from './surname_chips'

const SURNAMES_OFFERED = 6

/** Anybody in the tree by name: `/t/:slug/buscar?q=`. */
@Component({
  selector: 'app-search',
  imports: [
    PersonFinder,
    PersonList,
    RtSectionComponent,
    RtStackComponent,
    RtTextDirective,
    SurnameChips,
    TranslocoPipe,
    ViewerChoice,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 rtText="display">{{ 'search.title' | transloco }}</h1>
    <app-person-finder #finder [label]="'search.label' | transloco" [query]="q()">
      <rt-stack gap="lg">
        <!-- Seen as somebody else, the notice of the layout already says it. -->
        @if (!store.isSeenAsSomeoneElse()) {
          <app-viewer-choice />
        }
        @if (recent.hasValue() && recent.value().length > 0) {
          <rt-section data-testid="search.recent" [heading]="'search.recent' | transloco">
            <app-person-list [persons]="recent.value()" [label]="'search.recent' | transloco" />
          </rt-section>
        }
        @if (surnames.hasValue() && surnames.value().length > 0) {
          <rt-section data-testid="search.surnames" [heading]="'search.surnames' | transloco">
            <app-surname-chips [surnames]="surnames.value()" (look)="finder.look($event)" />
          </rt-section>
        }
      </rt-stack>
    </app-person-finder>
  `,
})
export default class SearchPage {
  protected readonly store = inject(TreeStore)

  /** From the address. */
  readonly q = input<unknown>()

  protected readonly recent = this.store.recentlySeen()
  protected readonly surnames = this.store.commonSurnames(SURNAMES_OFFERED)
}
