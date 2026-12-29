import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
} from '@angular/core'
import { RouterLink } from '@angular/router'
import type { Face } from '../face/face'
import { RtFaceComponent } from '../face/face.component'
import type { IconName } from '../icon/icon-names'
import { RtIconCircleComponent } from '../icon/icon-circle.component'
import { RtStatePillComponent } from '../state-pill/state-pill.component'
import type { MessageLine } from './message-line'
import type { MessageState } from './message-state'

let created = 0

/** What somebody typed. */
const QUOTE = 'min-w-0 border-l-2 border-hairline-strong pl-3 wrap-break-word text-ink-1'

/**
 * Something somebody sent or said, whole: who or what it is about, how it stands, the words
 * as they were typed and when. What can be done with it is its content, in a row at the foot
 * (`rtMessageMore` goes between the two, such as the people it names).
 *
 * What somebody else typed is a quotation: text and nothing else, with its own lines and in
 * its own direction, and never inside a sentence of the app, which it could imitate. A word as wide as the page breaks; every other stays whole. `wide` is
 * the one that a desktop shows beside its list.
 */
@Component({
  selector: 'rt-message',
  imports: [RouterLink, RtFaceComponent, RtIconCircleComponent, RtStatePillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
    'role': 'group',
    '[attr.aria-labelledby]': 'namedBy()',
  },
  template: `
    <div class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
      @if (face(); as face) {
        <!-- The name is next to it. -->
        <span [class]="(wide() ? 'w-16' : 'w-9') + ' shrink-0'">
          <rt-face size="fill" alt="" [face]="face" />
        </span>
      } @else if (icon(); as icon) {
        <rt-icon-circle [name]="icon" />
      }
      <div class="min-w-0 flex-1 basis-[min-content]">
        @if (label(); as label) {
          <p class="type-caption wrap-break-word text-ink-2" [id]="labelId">{{ label }}</p>
        }
        <div role="heading" [class]="headingLook()" [attr.aria-level]="level()" [id]="headingId">
          @if (link(); as link) {
            <a
              class="inline-flex min-h-(--target) max-w-full items-center text-accent hover:text-accent-hover active:text-accent-pressed"
              data-part="link"
              [routerLink]="link"
              ><bdi class="min-w-0 wrap-break-word">{{ heading() }}</bdi></a
            >
          } @else {
            <bdi>{{ heading() }}</bdi>
          }
        </div>
      </div>
      @if (state(); as state) {
        <rt-state-pill [text]="state.text" [tone]="state.tone" [icon]="state.icon" />
      }
    </div>
    @if (words(); as words) {
      <p class="type-body wrap-break-word text-ink-1" data-part="words">{{ words }}</p>
    }
    @if (typed(); as typed) {
      <blockquote [class]="quote + ' type-body whitespace-pre-line'" dir="auto" data-part="typed">
        {{ typed }}
      </blockquote>
    }
    <ng-content select="[rtMessageMore]" />
    @for (line of lines(); track $index) {
      @if (typedOf(line); as typed) {
        <blockquote [class]="quote + ' type-label'" dir="auto">{{ typed }}</blockquote>
      } @else {
        <p class="type-caption wrap-break-word text-ink-2">{{ line }}</p>
      }
    }
    <div class="flex flex-wrap items-center gap-x-2 gap-y-1 empty:hidden" data-part="acts">
      <ng-content />
    </div>
  `,
})
export class RtMessageComponent {
  readonly face = input<Face | null>(null)
  /** In place of a face, for what is about nobody. */
  readonly icon = input<IconName>()
  /** Over the heading: "Aviso sobre". */
  readonly label = input<string | null>(null)
  readonly heading = input.required<string>()
  /** Where the heading leads. */
  readonly link = input<string | null>(null)
  readonly state = input<MessageState | null>(null)
  /** What the app says of it. */
  readonly words = input<string | null>(null)
  /** What somebody typed: a quotation with a bar at its side, apart from the words of the app. */
  readonly typed = input<string | null>(null)
  /** Under the words, one line each: who sent it, when. */
  readonly lines = input<readonly MessageLine[]>([])
  readonly wide = input(false, { transform: booleanAttribute })
  readonly level = input(3)

  protected readonly quote = QUOTE
  protected readonly headingId = `rt-message-${++created}`
  protected readonly labelId = `${this.headingId}-label`
  /** With the label: it tells a name that somebody typed from the words of the app. */
  protected readonly namedBy = computed(() =>
    this.label() ? `${this.labelId} ${this.headingId}` : this.headingId
  )
  protected readonly classes = computed(
    () =>
      'flex min-w-0 flex-col rounded-md bg-surface-1 text-ink-1 ' +
      (this.wide() ? 'gap-4 p-6' : 'gap-2 p-4')
  )
  protected readonly headingLook = computed(
    () =>
      'min-w-0 wrap-break-word ' +
      (this.wide() ? 'type-title' : this.link() ? 'type-label font-bold' : 'type-name-row')
  )

  protected typedOf(line: MessageLine): string | null {
    return typeof line === 'string' ? null : line.typed
  }
}
