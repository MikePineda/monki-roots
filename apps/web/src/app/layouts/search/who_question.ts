import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeStore } from '../../core/tree/tree.store'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { PersonChooser } from './person_chooser'
import { PersonFinder } from './person_finder'

const NEAREST_OFFERED = 12

/**
 * "Who am I?": the closest family, a search, and what to do for somebody the tree does
 * not have. It only tells who was chosen: the page and the first visit go on from there.
 */
@Component({
  selector: 'app-who-question',
  imports: [
    PersonChooser,
    PersonFinder,
    RtNoteComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="md">
      <rt-stack gap="sm">
        <!-- It can take the focus when it comes in place of another screen. -->
        <h1 rtText="display" tabindex="-1" data-testid="who.title">{{ heading() }}</h1>
        <p rtText="body" rtTextTone="secondary">{{ 'who.text' | transloco }}</p>
      </rt-stack>
      <app-person-finder
        [label]="'who.label' | transloco"
        [chooses]="true"
        (choose)="choose.emit($event)"
      >
        @if (nearest.hasValue()) {
          <rt-stack gap="sm">
            <h2 rtText="label">{{ 'who.nearest' | transloco }}</h2>
            <app-person-chooser
              [persons]="nearest.value()"
              [label]="'who.nearest' | transloco"
              (choose)="choose.emit($event)"
            />
          </rt-stack>
        }
      </app-person-finder>
      <!-- Whoever is not in the tree: the place of "I am the child of…" when there is one. -->
      <rt-note icon="users" data-testid="who.outside" [text]="'who.outside' | transloco" />
    </rt-stack>
  `,
})
export class WhoQuestion {
  private readonly store = inject(TreeStore)

  readonly heading = input.required<string>()
  /** The id of the person somebody said they are. */
  readonly choose = output<string>()

  protected readonly nearest = this.store.nearest(NEAREST_OFFERED)
}
