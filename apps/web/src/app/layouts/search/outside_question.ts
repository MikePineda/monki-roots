import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  inject,
  input,
  output,
  signal,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeStore } from '../../core/tree/tree.store'
import type { DescendantViewer } from '../../domain/tree/descendant_viewer'
import { LineQuestion } from './line_question'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { PersonChooser } from './person_chooser'
import { PersonFinder } from './person_finder'

const NEAREST_OFFERED = 12

/**
 * "I am not in the tree": somebody of it, and then what that person is to whoever asks,
 * with every step of the way up (`LineQuestion`). A few taps and no name, because the tree
 * is then drawn from somebody who exists on this device only.
 */
@Component({
  selector: 'app-outside-question',
  imports: [
    PersonChooser,
    PersonFinder,
    LineQuestion,
    RtButtonComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (chosenId() === null) {
      <rt-stack gap="md">
        <rt-stack gap="sm">
          <h1 rtText="display" tabindex="-1" data-testid="outsider.title">
            {{ 'who.outsider.title' | transloco }}
          </h1>
          <p rtText="body" rtTextTone="secondary">{{ 'who.outsider.text' | transloco }}</p>
        </rt-stack>
        <app-person-finder
          [label]="'who.outsider.label' | transloco"
          [chooses]="true"
          [chooseAction]="'who.outsider.choose' | transloco"
          (choose)="chosenId.set($event)"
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
                [action]="'who.outsider.choose' | transloco"
                (choose)="chosenId.set($event)"
              />
            </rt-stack>
          }
        </app-person-finder>
        <button
          rt-button
          type="button"
          variant="text"
          data-testid="outsider.back"
          (click)="inside.emit()"
        >
          {{ 'who.outsider.back' | transloco }}
        </button>
      </rt-stack>
    } @else {
      <app-line-question
        [personId]="chosenId()!"
        [backLabel]="'who.outsider.other' | transloco"
        (descend)="descend.emit($event)"
        (back)="chosenId.set(null)"
      />
    }
  `,
})
export class OutsideQuestion {
  protected readonly store = inject(TreeStore)

  /** Whose closest family is offered while nobody answered: see `WhoQuestion`. */
  readonly familyOf = input<string | null>()
  /** Whose descendant somebody said they are, through whom, and with whom beside them. */
  readonly descend = output<DescendantViewer>()
  /** "I am in the tree": back to the question that asks who they are. */
  readonly inside = output<void>()

  protected readonly nearest = this.store.nearest(NEAREST_OFFERED)
  protected readonly chosenId = signal<string | null>(null)

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    let asked: HTMLElement | null = null
    // Back from what a person is to somebody, the first question takes the focus again:
    // the other takes it for itself each time it comes.
    afterRenderEffect(() => {
      const heading = this.chosenId() === null ? host.querySelector('h1') : null
      if (heading !== null && heading !== asked) heading.focus()
      asked = heading
    })
  }
}
