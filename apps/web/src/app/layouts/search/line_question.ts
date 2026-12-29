import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeStore } from '../../core/tree/tree.store'
import { lineAnswerKey } from '../../domain/invitation/descendant_words'
import {
  DESCENDANT_STEPS,
  lineCode,
  linesTo,
  type DescendantLine,
  type DescendantSteps,
} from '../../domain/tree/descendant_line'
import type { DescendantViewer } from '../../domain/tree/descendant_viewer'
import { partnersBeside } from '../../domain/tree/partners_beside'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { namelessKey } from '../../domain/tree/nameless_key'

/**
 * What a person of the tree is to somebody it does not have, said whole: "my grandmother,
 * my mother's mother" is one press, so no step of the way is left to guess. Then, when the
 * tree has somebody beside that person, whether the viewer descends from them too. It
 * tells the answer and changes nothing.
 */
@Component({
  selector: 'app-line-question',
  imports: [
    RtButtonComponent,
    RtEmptyStateComponent,
    RtLoadingStateComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (person(); as person) {
      @let name = person.name.trim();
      @if (line() === null) {
        <rt-stack gap="lg">
          <h1 rtText="display" tabindex="-1" data-testid="outsider.relation">
            @if (name) {
              {{ 'who.outsider.relation' | transloco: { name } }}
            } @else {
              {{ 'who.outsider.relationHidden' | transloco }}
            }
          </h1>
          <rt-stack gap="sm">
            @for (answer of answers(); track answer.code) {
              <button
                rt-button
                type="button"
                [attr.data-testid]="'outsider.is.' + answer.code"
                (click)="say(answer.line)"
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
            (click)="back.emit()"
          >
            {{ backLabel() }}
          </button>
        </rt-stack>
      } @else {
        <rt-stack gap="lg">
          <rt-stack gap="sm">
            <h1 rtText="display" tabindex="-1" data-testid="outsider.partner">
              {{ 'who.outsider.partner.title' | transloco }}
            </h1>
            <p rtText="body" rtTextTone="secondary">
              @if (name) {
                {{ 'who.outsider.partner.text' | transloco: { name } }}
              } @else {
                {{ 'who.outsider.partner.textHidden' | transloco }}
              }
            </p>
          </rt-stack>
          <rt-stack gap="sm">
            @for (partner of partners(); track partner.id; let at = $index) {
              <button
                rt-button
                type="button"
                [attr.data-testid]="'outsider.partner.' + at"
                (click)="tell(partner.id)"
              >
                {{
                  'who.outsider.partner.also'
                    | transloco: { name: partner.name.trim() || (namelessKey(partner) | transloco) }
                }}
              </button>
            }
            <button
              rt-button
              type="button"
              data-testid="outsider.partner.none"
              (click)="tell(null)"
            >
              @if (name) {
                {{ 'who.outsider.partner.none' | transloco: { name } }}
              } @else {
                {{ 'who.outsider.partner.noneHidden' | transloco }}
              }
            </button>
          </rt-stack>
          <button
            rt-button
            type="button"
            variant="text"
            data-testid="outsider.line"
            (click)="line.set(null)"
          >
            {{ 'who.outsider.partner.back' | transloco }}
          </button>
        </rt-stack>
      }
    } @else if (sheet.error()) {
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
export class LineQuestion {
  protected readonly namelessKey = namelessKey

  protected readonly store = inject(TreeStore)

  /** The person of the tree that somebody descends from. */
  readonly personId = input.required<string>()
  /** How far below, when a link already said it: only the lines of that length are offered. */
  readonly steps = input<DescendantSteps>()
  /** What the way back says: it leads to wherever this question came from. */
  readonly backLabel = input.required<string>()
  /** All of it: whose descendant, through whom, and with whom beside them. */
  readonly descend = output<DescendantViewer>()
  readonly back = output<void>()

  /** As the tree serves them: a hidden name stays hidden, and the gender picks the lines. */
  protected readonly sheet = this.store.person(() => this.personId())
  protected readonly person = computed(() => {
    const sheet = this.sheet.hasValue() ? this.sheet.value() : undefined
    return sheet?.id === this.personId() ? sheet : undefined
  })
  protected readonly answers = computed(() => {
    const gender = this.person()?.gender ?? 'unknown'
    const steps = this.steps()
    return (steps === undefined ? DESCENDANT_STEPS : [steps])
      .flatMap((distance) => linesTo(gender, distance))
      .map((line) => ({ line, code: lineCode(line), key: lineAnswerKey(line) }))
  })
  /** Whoever the tree has beside that person: with a child of both, or as a couple. */
  protected readonly partners = computed(() => {
    const person = this.person()
    return person === undefined ? [] : partnersBeside(person)
  })
  /** The line that was said, while the second question is asked. Another person starts again. */
  protected readonly line = linkedSignal<string, DescendantLine | null>({
    source: this.personId,
    computation: () => null,
  })

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    let asked: HTMLElement | null = null
    // Each question takes the place of the one before: its heading takes the focus.
    afterRenderEffect(() => {
      this.person()
      this.line()
      const heading = host.querySelector('h1')
      if (heading !== null && heading !== asked) heading.focus()
      asked = heading
    })
  }

  protected say(line: DescendantLine): void {
    if (this.partners().length === 0) this.tell(null, line)
    else this.line.set(line)
  }

  protected tell(partnerId: string | null, line = this.line()): void {
    if (line !== null) this.descend.emit({ personId: this.personId(), line, partnerId })
  }
}
