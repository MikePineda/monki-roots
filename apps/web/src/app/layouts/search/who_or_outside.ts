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
import type { DescendantViewer } from '../../domain/tree/descendant_viewer'
import { OutsideQuestion } from './outside_question'
import { WhoQuestion } from './who_question'

/**
 * "Who am I?", and in its place "I am not in the tree" once somebody says so: one of the
 * two is on screen. It tells the answer of either and changes nothing itself.
 */
@Component({
  selector: 'app-who-or-outside',
  imports: [OutsideQuestion, WhoQuestion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isOutside()) {
      <app-outside-question
        [familyOf]="familyOf()"
        (descend)="descend.emit($event)"
        (inside)="isOutside.set(false)"
      />
    } @else {
      <app-who-question
        [heading]="heading()"
        [familyOf]="familyOf()"
        (choose)="choose.emit($event)"
        (outside)="isOutside.set(true)"
      />
    }
  `,
})
export class WhoOrOutside {
  /** Of "Who am I?". */
  readonly heading = input.required<string>()
  /** Whose closest family both questions offer while nobody answered: see `WhoQuestion`. */
  readonly familyOf = input<string | null>()
  /** The id of the person somebody said they are. */
  readonly choose = output<string>()
  /** Whose descendant somebody said they are, and how far below. */
  readonly descend = output<DescendantViewer>()

  protected readonly isOutside = signal(false)

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    let isFirst = true
    // Back from "I am not in the tree", the heading of "Who am I?" takes the focus again.
    // The other question takes it for itself each time it comes.
    afterRenderEffect(() => {
      const isOutside = this.isOutside()
      if (!isFirst && !isOutside) host.querySelector('h1')?.focus()
      isFirst = false
    })
  }
}
