import { Injectable, inject } from '@angular/core'
import { TranslocoService, translateObjectSignal } from '@jsverse/transloco'
import type { NestedPhrase } from '../../domain/phrase'
import { LanguageService } from './language.service'

/**
 * The words of a phrase for a `computed`, which has to read a signal to notice
 * that another language is ready. A page provides its own.
 */
@Injectable()
export class PhraseTexts {
  private readonly transloco = inject(TranslocoService)
  private readonly ready = translateObjectSignal('app')
  readonly language = inject(LanguageService).language

  /** A text that is already in words comes back as it is. */
  say(text: string | NestedPhrase): string {
    this.ready()
    if (typeof text === 'string') return text
    const params = Object.entries(text.params).map(([name, value]) => [name, this.say(value)])
    return this.transloco.translate(text.key, Object.fromEntries(params))
  }

  key(key: string, params: NestedPhrase['params'] = {}): string {
    return this.say({ key, params })
  }
}
