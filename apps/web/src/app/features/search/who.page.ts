import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeStore } from '../../core/tree/tree.store'
import { treePath } from '../../domain/address/tree_path'
import { BackButton } from '../../layouts/people/back_button'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { PersonChooser } from './person_chooser'
import { PersonFinder } from './person_finder'

const NEAREST_OFFERED = 12

/** "Who am I?": the person everything is seen from. */
@Component({
  selector: 'app-who',
  imports: [
    BackButton,
    PersonChooser,
    PersonFinder,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="md"
      ><rt-stack gap="sm">
        <app-back-button />
        <h1 rtText="display">{{ 'who.title' | transloco }}</h1>
        <p rtText="body" rtTextTone="secondary">{{ 'who.text' | transloco }}</p>
      </rt-stack>
      <app-person-finder
        [label]="'who.label' | transloco"
        [query]="q()"
        [chooses]="true"
        (choose)="choose($event)"
      >
        @if (nearest.hasValue()) {
          <rt-stack gap="sm">
            <h2 rtText="label">{{ 'who.nearest' | transloco }}</h2>
            <app-person-chooser
              [persons]="nearest.value()"
              [label]="'who.nearest' | transloco"
              (choose)="choose($event)"
            />
          </rt-stack>
        }</app-person-finder
    ></rt-stack>
  `,
})
export default class WhoPage {
  private readonly store = inject(TreeStore)
  private readonly router = inject(Router)

  /** From the address. */
  readonly q = input<unknown>()

  protected readonly nearest = this.store.nearest(NEAREST_OFFERED)

  protected choose(personId: string): void {
    if (this.store.chooseViewer(personId)) {
      void this.router.navigateByUrl(treePath(this.store.slug() ?? ''))
    }
  }
}
