import { ChangeDetectionStrategy, Component, input, output } from '@angular/core'
import type { Face } from '../face/face'
import { RtFaceComponent } from '../face/face.component'
import type { IconName } from '../icon/icon-names'
import { RtIconCircleComponent } from '../icon/icon-circle.component'

/**
 * Who looks at the tree, as the page about them says it: the face (or an icon in a circle
 * of the warm wash for somebody the tree has no face of), a caption ("Tú eres"), the name or
 * the sentence that stands for it, one line under it, and the way to change the answer.
 *
 * It stands in a card. The action is a button that keeps the focus, since what it opens
 * gives the focus back to it; in a narrow card it goes under the name, which keeps 224px.
 */
@Component({
  selector: 'rt-who',
  imports: [RtFaceComponent, RtIconCircleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 flex-wrap items-center gap-3' },
  template: `
    @if (face(); as face) {
      <rt-face size="medium" [face]="face" />
    } @else {
      <rt-icon-circle [name]="icon()" />
    }
    <p class="flex min-w-56 flex-1 flex-col">
      <span class="type-caption text-ink-2">{{ label() }}</span>&ngsp;
      <span class="type-name wrap-anywhere text-ink-1" data-testid="who.name">{{
        name()
      }}</span>&ngsp;
      @if (detail(); as detail) {
        <span class="type-caption wrap-anywhere text-ink-2">{{ detail }}</span>
      }
    </p>
    @if (action(); as action) {
      <button
        #button
        type="button"
        [attr.aria-haspopup]="opens() === 'dialog' ? 'dialog' : null"
        data-testid="who.change"
        class="type-label ring-inside min-h-(--target) shrink-0 cursor-pointer rounded-full px-3 text-accent hover:text-accent-hover active:text-accent-pressed"
        (click)="button.focus(); act.emit()"
      >
        {{ action }}
      </button>
    }
  `,
})
export class RtWhoComponent {
  readonly face = input<Face | null>(null)
  /** What stands in the circle without a face: `user`, or `eye` for whoever only looks. */
  readonly icon = input<IconName>('user')
  /** "Tú eres". */
  readonly label = input.required<string>()
  readonly name = input.required<string>()
  /** From whom the tree is drawn. */
  readonly detail = input<string>()
  /** "Cambiar". Without it there is no button. */
  readonly action = input<string>()
  /** What the button leads to: a dialog over the page, or another page. */
  readonly opens = input<'dialog' | 'page'>('dialog')
  readonly act = output<void>()
}
