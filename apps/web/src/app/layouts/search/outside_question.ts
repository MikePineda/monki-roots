import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeStore } from '../../core/tree/tree.store'
import { ancestorAnswerKey } from '../../domain/invitation/descendant_words'
import { DESCENDANT_STEPS, type DescendantViewer } from '../../domain/tree/descendant_viewer'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { PersonChooser } from './person_chooser'
import { PersonFinder } from './person_finder'

const NEAREST_OFFERED = 12

/**
 * "I am not in the tree": somebody of it, and what that person is to whoever asks: a
 * parent, a grandparent or a great-grandparent. Two taps and no name, because the tree is
 * then drawn from somebody who exists on this device only.
 */
@Component({
  selector: 'app-outside-question',
  imports: [
    PersonChooser,
    PersonFinder,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtLoadingStateComponent,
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
    } @else if (chosen(); as chosen) {
      <rt-stack gap="lg">
        <h1 rtText="display" tabindex="-1" data-testid="outsider.relation">
          @if (chosen.name.trim(); as name) {
            {{ 'who.outsider.relation' | transloco: { name } }}
          } @else {
            {{ 'who.outsider.relationHidden' | transloco }}
          }
        </h1>
        <rt-stack gap="sm">
          @for (answer of answers(); track answer.steps) {
            <button
              rt-button
              type="button"
              [attr.data-testid]="'outsider.is.' + answer.steps"
              (click)="descend.emit({ personId: chosen.id, steps: answer.steps })"
            >
              {{ answer.key | transloco }}
            </button>
          }
        </rt-stack>
        <button
          rt-button
          type="button"
          variant="text"
          data-testid="outsider.other"
          (click)="chosenId.set(null)"
        >
          {{ 'who.outsider.other' | transloco }}
        </button>
      </rt-stack>
    } @else if (persons.error()) {
      <rt-empty-state
        data-testid="outsider.failed"
        icon="circle-alert"
        [level]="1"
        [heading]="'tree.failedTitle' | transloco"
        [text]="'tree.failedText' | transloco"
      >
        <button rt-button type="button" (click)="store.restart()">
          {{ 'tree.retry' | transloco }}
        </button>
      </rt-empty-state>
    } @else {
      <rt-loading-state data-testid="outsider.loading" [label]="'tree.loading' | transloco" />
    }
  `,
})
export class OutsideQuestion {
  protected readonly store = inject(TreeStore)

  /** Whose closest family is offered while nobody answered: see `WhoQuestion`. */
  readonly familyOf = input<string | null>()
  /** Whose descendant somebody said they are, and how far below. */
  readonly descend = output<DescendantViewer>()
  /** "I am in the tree": back to the question that asks who they are. */
  readonly inside = output<void>()

  protected readonly nearest = this.store.nearest(NEAREST_OFFERED)
  protected readonly chosenId = signal<string | null>(null)
  protected readonly persons = this.store.persons(() => {
    const id = this.chosenId()
    return id === null ? undefined : [id]
  })
  /** As the tree serves them: a hidden name stays hidden, and the gender picks the words. */
  protected readonly chosen = computed(() => {
    const id = this.chosenId()
    const persons = this.persons.hasValue() ? this.persons.value() : []
    return persons.find((person) => person.id === id)
  })
  protected readonly answers = computed(() => {
    const gender = this.chosen()?.gender ?? 'unknown'
    return DESCENDANT_STEPS.map((steps) => ({ steps, key: ancestorAnswerKey(steps, gender) }))
  })

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    let asked: HTMLElement | null = null
    // Each of the two questions takes the place of the one before: its heading takes the focus.
    afterRenderEffect(() => {
      this.chosenId()
      this.chosen()
      const heading = host.querySelector('h1')
      if (heading !== null && heading !== asked) heading.focus()
      asked = heading
    })
  }
}
