import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { CLOCK } from '../../core/clock'
import { LanguageService } from '../../core/i18n/language.service'
import { TreeGate } from '../../core/tree/tree_gate'
import { numberText } from '../../domain/number_text'
import type { Phrase } from '../../domain/phrase'
import { pluralKey } from '../../domain/plural_key'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtRiverComponent } from '../../shared/ui/river/river.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextFieldComponent } from '../../shared/ui/text-field/text-field.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

type Attempt = 'idle' | 'submitting' | 'wrong' | 'limited' | 'offline' | 'failed'

/** From here on a wait reads better in minutes. */
const LONGEST_WAIT_IN_SECONDS = 90

/**
 * Asks for the family's passphrase. The passphrase lives in this component
 * and in the body of one request, and nowhere else.
 */
@Component({
  selector: 'app-unlock-screen',
  imports: [
    RtButtonComponent,
    RtRiverComponent,
    RtStackComponent,
    RtTextDirective,
    RtTextFieldComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="lg">
      <rt-river />
      <rt-stack gap="none">
        <p rtText="label">{{ 'unlock.eyebrow' | transloco }}</p>
        <h1 rtText="display" data-testid="unlock.name">{{ gate.treeName() }}</h1>
      </rt-stack>
      <!-- "post", so that not even a form sent without script puts the passphrase in the address. -->
      <form method="post" novalidate data-testid="unlock.form" (submit)="submit($event)">
        <rt-stack gap="md">
          <rt-text-field
            kind="passphrase"
            data-testid="unlock.passphrase"
            [label]="'unlock.passphrase' | transloco"
            [revealLabel]="'unlock.reveal' | transloco"
            [hideLabel]="'unlock.hide' | transloco"
            [disabled]="attempt() === 'limited'"
            [errorKind]="attempt() === 'wrong' ? 'value' : 'other'"
            [errorIcon]="attempt() === 'limited' ? 'clock' : 'circle-alert'"
            [errorLead]="lead() | transloco"
            [error]="problem().key | transloco: problem().params"
            [(value)]="passphrase"
          />
          <button
            rt-button
            type="submit"
            variant="primary"
            data-testid="unlock.submit"
            [disabled]="attempt() === 'limited'"
            [loading]="attempt() === 'submitting'"
            [loadingLabel]="'unlock.submitting' | transloco"
          >
            {{ action().key | transloco: action().params }}
          </button>
        </rt-stack>
      </form>
    </rt-stack>
  `,
})
export class UnlockScreen {
  protected readonly gate = inject(TreeGate)
  private readonly now = inject(CLOCK)
  private readonly language = inject(LanguageService).language
  private readonly injector = inject(Injector)
  private readonly field = viewChild.required(RtTextFieldComponent)

  protected readonly passphrase = signal('')
  protected readonly attempt = signal<Attempt>('idle')
  /** The wait as the server gave it: the sentence is read once, so it does not count down. */
  private readonly wait = signal(0)
  private readonly secondsLeft = signal(0)
  private countdown: ReturnType<typeof setInterval> | undefined

  protected readonly lead = computed(() => {
    const attempt = this.attempt()
    return attempt === 'idle' || attempt === 'submitting' ? '' : `unlock.${attempt}Lead`
  })

  protected readonly problem = computed<Phrase>(() => {
    const attempt = this.attempt()
    if (attempt === 'limited') return this.waiting('unlock.limited', this.wait())
    const isQuiet = attempt === 'idle' || attempt === 'submitting'
    return { key: isQuiet ? '' : `unlock.${attempt}`, params: {} }
  })

  protected readonly action = computed<Phrase>(() =>
    this.attempt() === 'limited'
      ? this.waiting('unlock.wait', this.secondsLeft())
      : { key: 'unlock.submit', params: {} }
  )

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.countdown))
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault()
    if (this.attempt() === 'submitting' || this.attempt() === 'limited') return
    if (this.passphrase() === '') return this.field().focus()

    this.attempt.set('submitting')
    const result = await this.gate.unlock(this.passphrase())
    switch (result.kind) {
      case 'unlocked':
        this.passphrase.set('')
        return
      case 'wrong_passphrase':
        this.attempt.set('wrong')
        return this.field().focus()
      case 'too_many_attempts':
        return this.waitFor(result.retryAfterSeconds)
      case 'offline':
        return this.attempt.set('offline')
      // When it is not found, the gate has already changed the screen.
      case 'not_found':
      case 'failed':
        return this.attempt.set('failed')
    }
  }

  /** Measured against the clock: a phone that slept does not wait longer. */
  private waitFor(seconds: number): void {
    const end = this.now().getTime() + seconds * 1000
    const tick = () => {
      const left = Math.ceil((end - this.now().getTime()) / 1000)
      this.secondsLeft.set(left)
      if (left > 0) return
      clearInterval(this.countdown)
      this.attempt.set('idle')
      // The disabled field lost the focus; it can take it once it is enabled again.
      afterNextRender(() => this.field().focus(), { injector: this.injector })
    }
    this.wait.set(seconds)
    this.secondsLeft.set(seconds)
    this.attempt.set('limited')
    clearInterval(this.countdown)
    this.countdown = setInterval(tick, 1000)
  }

  private waiting(key: string, seconds: number): Phrase {
    const inMinutes = seconds > LONGEST_WAIT_IN_SECONDS
    const count = inMinutes ? Math.ceil(seconds / 60) : seconds
    const language = this.language()
    return {
      key: pluralKey(`${key}${inMinutes ? 'Minutes' : 'Seconds'}`, count, language),
      params: { count: numberText(count, language) },
    }
  }
}
