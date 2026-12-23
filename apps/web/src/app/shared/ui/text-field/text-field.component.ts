import { ChangeDetectionStrategy, Component, computed, input, model, signal } from '@angular/core'
import { RtIconComponent } from '../icon/icon.component'

export type TextFieldKind = 'text' | 'passphrase'

let created = 0

/**
 * A labelled text input. The `passphrase` kind hides what is typed and adds a
 * button to reveal it. An error is said in ink, with an icon and a sentence:
 * red only means "you can tap this".
 */
@Component({
  selector: 'rt-text-field',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-2' },
  template: `
    <label class="type-label text-ink-2" [attr.for]="id">{{ label() }}</label>
    <div [class]="boxClasses()">
      <input
        #field
        class="type-body min-h-(--target) min-w-0 flex-1 bg-transparent px-3 text-ink-1 outline-none disabled:text-ink-3"
        [id]="id"
        [type]="secret() && !revealed() ? 'password' : 'text'"
        [attr.name]="name() ?? null"
        [attr.autocomplete]="autocomplete() ?? (secret() ? 'current-password' : null)"
        [attr.autocapitalize]="secret() ? 'none' : null"
        [attr.spellcheck]="secret() ? 'false' : null"
        [attr.aria-invalid]="error() ? 'true' : null"
        [attr.aria-describedby]="description()"
        [disabled]="disabled()"
        [value]="value()"
        (input)="value.set(field.value)"
      />
      @if (secret()) {
        <button
          type="button"
          class="ring-inside inline-flex size-(--button) shrink-0 cursor-pointer items-center justify-center text-accent hover:text-accent-hover active:text-accent-pressed"
          [attr.aria-label]="revealed() ? hideLabel() : revealLabel()"
          (mousedown)="$event.preventDefault()"
          (click)="revealed.set(!revealed())"
        >
          <rt-icon [name]="revealed() ? 'eye-off' : 'eye'" />
        </button>
      }
    </div>
    @if (hint()) {
      <p class="type-label text-ink-2" [id]="hintId">{{ hint() }}</p>
    }
    <div aria-live="polite">
      @if (error()) {
        <p class="type-label flex gap-2 text-ink-1">
          <rt-icon name="circle-alert" />
          <span class="min-w-0 wrap-anywhere" [id]="errorId">{{ error() }}</span>
        </p>
      }
    </div>
  `,
})
export class RtTextFieldComponent {
  readonly label = input.required<string>()
  readonly value = model('')
  readonly kind = input<TextFieldKind>('text')
  readonly hint = input<string>()
  /** What went wrong and what to do next. */
  readonly error = input<string>()
  readonly name = input<string>()
  readonly autocomplete = input<string>()
  readonly disabled = input(false)
  /** Accessible names of the passphrase button. */
  readonly revealLabel = input<string>()
  readonly hideLabel = input<string>()

  protected readonly id = `rt-text-field-${++created}`
  protected readonly hintId = `${this.id}-hint`
  protected readonly errorId = `${this.id}-error`
  protected readonly revealed = signal(false)
  protected readonly secret = computed(() => this.kind() === 'passphrase')
  protected readonly description = computed(
    () =>
      [this.hint() && this.hintId, this.error() && this.errorId].filter(Boolean).join(' ') || null
  )
  protected readonly boxClasses = computed(
    () =>
      'ring-field flex min-h-(--field) items-center rounded-sm bg-surface-1 ' +
      (this.error() ? 'border-2 border-ink-1' : 'border border-hairline-strong')
  )
}
