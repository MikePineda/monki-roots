import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { LanguageService } from '../../core/i18n/language.service'
import { TreeGate } from '../../core/tree/tree_gate'
import type { LinkEntryResult } from '../../core/visitor/link_entry'
import type { Phrase } from '../../domain/phrase'
import { waitingPhrase } from '../../domain/waiting_phrase'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { RtWelcomeComponent } from '../../shared/ui/welcome/welcome.component'

/**
 * What the tree is, what it may have wrong and what happens on coming in, before anything
 * is sent. Nothing of the people of the tree is here: only its name is known. What went
 * wrong is said under the button, which is the way to try again.
 */
@Component({
  selector: 'app-welcome-screen',
  imports: [
    RtButtonComponent,
    RtNoteComponent,
    RtStackComponent,
    RtTextDirective,
    RtWelcomeComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-welcome data-testid="entry.welcome">
      <rt-stack rtWelcomeTitle gap="sm">
        <rt-stack shown="phone">
          <p rtText="label" data-testid="entry.tree">{{ gate.treeName() }}</p>
        </rt-stack>
        <h1 rtText="display" data-testid="entry.title">{{ 'entry.welcome.title' | transloco }}</h1>
      </rt-stack>
      <rt-note rtWelcomeNotice icon="feather" [text]="'entry.welcome.notice' | transloco" />
      <button
        rtWelcomeWay
        rt-button
        type="button"
        variant="primary"
        data-testid="entry.enter"
        [loading]="entering()"
        [loadingLabel]="'entry.welcome.entering' | transloco"
        (click)="enter.emit()"
      >
        {{ 'entry.welcome.enter' | transloco }}
      </button>
      <div rtWelcomeWay aria-live="polite" data-testid="entry.problem">
        @if (problem(); as problem) {
          <rt-note icon="circle-alert" [text]="problem.key | transloco: problem.params" />
        }
      </div>
      <rt-note
        rtWelcomeMore
        tone="plain"
        icon="user-round-check"
        [text]="'entry.welcome.say' | transloco"
      />
      <rt-note rtWelcomeMore tone="plain" icon="link" [text]="'entry.welcome.share' | transloco" />
    </rt-welcome>
  `,
})
export class WelcomeScreen {
  protected readonly gate = inject(TreeGate)
  private readonly language = inject(LanguageService).language

  readonly entering = input(false)
  readonly result = input<LinkEntryResult | null>(null)
  readonly enter = output<void>()

  protected readonly problem = computed<Phrase | null>(() => {
    const result = this.result()
    switch (result?.kind) {
      case 'tooMany':
        return waitingPhrase('entry.welcome.wait', result.retryAfterSeconds, this.language())
      case 'offline':
      case 'failed':
        return { key: `entry.welcome.${result.kind}`, params: {} }
      default:
        return null
    }
  })
}
