import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeStore } from '../../core/tree/tree.store'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { PersonChooser } from './person_chooser'
import { PersonFinder } from './person_finder'

const NEAREST_OFFERED = 12

/**
 * "Who am I?": the closest family, a search, and "I am not in the tree" for somebody it
 * does not have. It only tells what was answered: whoever holds it goes on from there.
 * The family is the viewer's, who comes first in it; on a first visit that is the root.
 */
@Component({
  selector: 'app-who-question',
  imports: [
    PersonChooser,
    PersonFinder,
    RtButtonComponent,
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
        @if (nearest.hasValue() && familyOf() !== null) {
          @let whose =
            familyOf() === undefined
              ? ('who.nearest' | transloco)
              : ('who.nearestOf' | transloco: { name: familyOf() });
          <rt-stack gap="sm">
            <h2 rtText="label" data-testid="who.nearest">{{ whose }}</h2>
            <app-person-chooser
              [persons]="nearest.value()"
              [label]="whose"
              (choose)="choose.emit($event)"
            />
          </rt-stack>
        }
      </app-person-finder>
      <!-- Whoever the tree does not have says whose child or grandchild they are. -->
      @if (store.takesOutsiders()) {
        <button rt-button type="button" data-testid="who.outside" (click)="outside.emit()">
          {{ 'who.outside' | transloco }}
        </button>
      } @else {
        <!-- Said, and not a button that would do nothing. -->
        <p rtText="caption" rtTextTone="secondary" data-testid="who.outsideUnavailable">
          {{ 'who.outsideUnavailable' | transloco }}
        </p>
      }
    </rt-stack>
  `,
})
export class WhoQuestion {
  protected readonly store = inject(TreeStore)

  readonly heading = input.required<string>()
  /**
   * Whose closest family is offered while nobody answered: the tree is still its root's,
   * and the list says so instead of "your family". `null` until the name is known.
   */
  readonly familyOf = input<string | null>()
  /** The id of the person somebody said they are. */
  readonly choose = output<string>()
  /** "I am not in the tree" was said. */
  readonly outside = output<void>()

  protected readonly nearest = this.store.nearest(NEAREST_OFFERED)
}
