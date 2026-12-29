import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core'
import type { BranchRef } from '../branch/branch'
import type { Face } from '../face/face'
import { RtFaceComponent } from '../face/face.component'
import { RtRelationPillComponent } from '../relation-pill/relation-pill.component'

/**
 * Who a page is about, understood at first glance: the face beside the name, the years and
 * the places, then what they are to the reader and how the reader reaches them. The face is
 * 76px on a phone and 168px on a desktop; pressing a portrait asks for a larger one, and
 * initials are nothing to press.
 *
 * The content comes last: a note about the living, the ways on. Where the longest word of
 * the name does not fit beside the face (a phone with large text), the name goes under it.
 */
@Component({
  selector: 'rt-person-header',
  imports: [RtFaceComponent, RtRelationPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 flex-col gap-3 desktop:gap-4' },
  template: `
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2 desktop:gap-x-6">
      @if (canEnlarge()) {
        <button
          type="button"
          aria-haspopup="dialog"
          data-testid="person.portrait"
          [class]="size + ' cursor-pointer rounded-full'"
          (click)="enlarge.emit()"
        >
          <rt-face
            size="fill"
            [face]="face()"
            [alt]="portraitAlt()"
            (lost)="portraitIsLost.set(true)"
          />
        </button>
      } @else {
        <span [class]="size"><rt-face size="fill" [face]="withoutPortrait()" /></span>
      }
      <div class="min-w-0 flex-1 basis-[min-content] wrap-break-word">
        <div #title [class]="nameClasses()" role="heading" [attr.aria-level]="level()">
          {{ name() }}
        </div>
        @for (line of lines(); track $index) {
          <p class="type-year mt-1 text-ink-2">{{ line }}</p>
        }
      </div>
    </div>
    @if (relation(); as relation) {
      <rt-relation-pill [text]="relation" [branch]="branch()" />
    }
    @if (way(); as way) {
      <p class="type-year wrap-break-word text-ink-2" data-testid="person.way">
        {{ way.label }}
        @for (step of way.steps; track $index) {
          <span class="text-ink-1">{{ step }}</span>
          @if (!$last) {
            <span aria-hidden="true"> › </span>
          }
        }
      </p>
    }
    <ng-content />
  `,
})
export class RtPersonHeaderComponent {
  readonly name = input.required<string>()
  /** Everybody has one: the portrait, the initials or the dashed ring. */
  readonly face = input.required<Face>()
  /** Years and places, one per line. */
  readonly lines = input<readonly string[]>([])
  /** What the portrait is, which is also the name of its button. */
  readonly portraitAlt = input('')
  readonly enlarge = output<void>()
  /** What they are to the reader, as a sentence. */
  readonly relation = input<string>()
  /** The branch the sentence names. */
  readonly branch = input<BranchRef>()
  /** "Llegas así: Tú › Quimbo › Krellia". */
  readonly way = input<{ label: string; steps: readonly string[] }>()
  /** Past the legendary line: the name in italics. */
  readonly legendary = input(false)
  /** Heading level, so it fits the outline of its page. */
  readonly level = input(1)

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly title = viewChild<ElementRef<HTMLElement>>('title')

  protected readonly size = 'block w-19 shrink-0 desktop:w-42'
  private readonly portraitAddress = computed(() => this.face().portrait?.src)
  /** Then there is nothing to press either. */
  protected readonly portraitIsLost = linkedSignal({
    source: this.portraitAddress,
    computation: () => false,
  })
  protected readonly canEnlarge = computed(
    () => this.portraitAddress() !== undefined && !this.portraitIsLost()
  )
  protected readonly withoutPortrait = computed<Face>(() => ({
    ...this.face(),
    portrait: undefined,
  }))
  protected readonly nameClasses = computed(
    () => `person-name text-balance ${this.legendary() ? 'text-ink-2 italic' : 'text-ink-1'}`
  )

  /** Where the name is on the screen, for an `rt-running-head`. */
  box(): DOMRect {
    return (this.title()?.nativeElement ?? this.host).getBoundingClientRect()
  }
}
