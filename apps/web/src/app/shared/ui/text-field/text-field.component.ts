import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core'
import type { IconName } from '../icon/icon-names'
import { RtIconComponent } from '../icon/icon.component'

export type TextFieldKind = 'text' | 'passphrase' | 'search'

let created = 0

/**
 * A labelled text input. The `passphrase` kind hides what is typed and adds a
 * button to reveal it; the `search` kind adds one to empty it. An error is said
 * in ink, with an icon and a sentence: red only means "you can tap this".
 */
@Component({
  selector: 'rt-text-field',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-2' },
  template: `
    <label class="type-label text-ink-2" [attr.for]="id">{{ label() }}</label>
    <div [class]="boxClasses()">
      @if (searching()) {
        <rt-icon class="pl-3" name="search" />
      }
      <input
        #field
        class="type-body min-h-(--target) min-w-0 flex-1 bg-transparent px-3 text-ink-1 outline-none disabled:text-ink-3 [&::-webkit-search-cancel-button]:hidden"
        [id]="id"
        [type]="searching() ? 'search' : secret() && !revealed() ? 'password' : 'text'"
        [attr.name]="name() ?? null"
        [attr.autocomplete]="
          autocomplete() ?? (secret() ? 'current-password' : searching() ? 'off' : null)
        "
        [attr.autocapitalize]="secret() ? 'none' : null"
        [attr.inputmode]="numeric() ? 'numeric' : null"
        [attr.enterkeyhint]="searching() ? 'search' : submitLabel() ? 'go' : null"
        [attr.autocorrect]="secret() || searching() ? 'off' : null"
        [attr.spellcheck]="secret() || searching() ? 'false' : null"
        [attr.aria-invalid]="error() && errorKind() === 'value' ? 'true' : null"
        [attr.aria-describedby]="description()"
        [disabled]="disabled()"
        [value]="value()"
        (input)="value.set(field.value)"
        (keydown.enter)="closeKeyboard(field)"
      />
      @if (searching() && value()) {
        <button
          type="button"
          class="ring-inside inline-flex size-(--target) shrink-0 cursor-pointer items-center justify-center text-accent hover:text-accent-hover active:text-accent-pressed"
          [attr.aria-label]="clearLabel()"
          (click)="value.set(''); field.focus()"
        >
          <rt-icon name="x" />
        </button>
      }
      @if (secret()) {
        <button
          type="button"
          class="ring-inside inline-flex size-(--target) shrink-0 cursor-pointer items-center justify-center text-accent hover:text-accent-hover active:text-accent-pressed disabled:cursor-default disabled:text-ink-3"
          [disabled]="disabled()"
          [attr.aria-label]="revealed() ? hideLabel() : revealLabel()"
          (mousedown)="$event.preventDefault()"
          (click)="revealed.set(!revealed())"
        >
          <rt-icon [name]="revealed() ? 'eye-off' : 'eye'" />
        </button>
      }
      @if (submitLabel()) {
        <button
          type="submit"
          class="type-body-strong ring-inside min-h-(--target) min-w-(--target) shrink-0 cursor-pointer px-4 text-accent hover:text-accent-hover active:text-accent-pressed"
        >
          {{ submitLabel() }}
        </button>
      }
    </div>
    @if (hint()) {
      <p class="type-label text-ink-2" [id]="hintId">{{ hint() }}</p>
    }
    <div aria-live="polite">
      @if (error()) {
        <p class="type-body flex gap-3 pt-1 text-ink-1">
          <rt-icon [name]="errorIcon()" />
          <span class="min-w-0 wrap-anywhere" [id]="errorId">
            @if (errorLead()) {
              <strong class="type-body-strong">{{ errorLead() }}</strong>
            }
            {{ error() }}
          </span>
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
  /** The error in a few words, in bold before the rest. */
  readonly errorLead = input<string>()
  readonly errorIcon = input<IconName>('circle-alert')
  /** `other` when nothing is wrong with what was typed, such as no connection. */
  readonly errorKind = input<'value' | 'other'>('value')
  readonly name = input<string>()
  readonly autocomplete = input<string>()
  readonly disabled = input(false)
  /** Accessible names of the passphrase button. */
  readonly revealLabel = input<string>()
  readonly hideLabel = input<string>()
  /** Accessible name of the button that empties a search. */
  readonly clearLabel = input<string>()

  /** Adds a button that sends the form around the field. */
  readonly submitLabel = input<string>()
  /** Only digits are expected: a phone shows its number keys. */
  readonly numeric = input(false)

  protected readonly id = `rt-text-field-${++created}`
  protected readonly hintId = `${this.id}-hint`
  protected readonly errorId = `${this.id}-error`
  protected readonly revealed = signal(false)
  protected readonly secret = computed(() => this.kind() === 'passphrase')
  /** The results are there already: Enter only takes the keyboard out of their way. */
  protected closeKeyboard(field: HTMLInputElement): void {
    if (this.searching()) field.blur()
  }

  protected readonly searching = computed(() => this.kind() === 'search')
  protected readonly description = computed(
    () =>
      [this.hint() && this.hintId, this.error() && this.errorId].filter(Boolean).join(' ') || null
  )
  protected readonly boxClasses = computed(() => {
    const box = 'ring-field flex min-h-(--control) items-center rounded-sm'
    if (this.disabled()) return `${box} border border-dashed border-hairline-strong bg-surface-2`
    const isWrong = this.error() && this.errorKind() === 'value'
    const edge = isWrong ? 'border-2 border-ink-1' : 'border border-hairline-strong'
    return `${box} bg-surface-1 ${edge}`
  })
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field')

  focus(): void {
    this.field().nativeElement.focus()
  }
}
