import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  inject,
  input,
  viewChild,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { EntryVisit } from './entry_visit'

/**
 * The head of a question of a first visit: the way back when there is a question behind,
 * and the question itself, which takes the focus when it takes the place of another.
 */
@Component({
  selector: 'app-question-head',
  imports: [RtButtonComponent, RtIconComponent, RtStackComponent, RtTextDirective, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      @if (hasBack) {
        <rt-stack direction="row">
          <button
            rt-button
            type="button"
            variant="text"
            data-testid="entry.back"
            (click)="visit.back()"
          >
            <rt-icon name="arrow-left" />
            {{ 'entry.back' | transloco }}
          </button>
        </rt-stack>
      }
      @if (eyebrow(); as eyebrow) {
        <p rtText="label">{{ eyebrow }}</p>
      }
      <h1 #title rtText="display" tabindex="-1" data-testid="entry.title">{{ heading() }}</h1>
      @if (lead(); as lead) {
        <p rtText="body" rtTextTone="secondary">{{ lead }}</p>
      }
    </rt-stack>
  `,
})
export class QuestionHead {
  protected readonly visit = inject(EntryVisit)

  readonly heading = input.required<string>()
  readonly lead = input<string>()
  readonly eyebrow = input<string>()

  /** Read once: a question is drawn anew each time it is asked. */
  protected readonly hasBack = this.visit.canGoBack()
  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title')

  constructor() {
    afterNextRender(() => this.title().nativeElement.focus({ preventScroll: true }))
  }
}
