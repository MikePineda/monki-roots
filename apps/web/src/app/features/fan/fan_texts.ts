import { Injectable, inject } from '@angular/core'
import { TranslocoService, translateObjectSignal } from '@jsverse/transloco'
import { LanguageService } from '../../core/i18n/language.service'
import { numberText } from '../../domain/number_text'
import type { FanText } from '../../domain/fan/fan_colouring'

/**
 * The words of the fan for a `computed`, which has to read a signal to notice
 * that another language is ready.
 */
@Injectable()
export class FanTexts {
  private readonly transloco = inject(TranslocoService)
  private readonly ready = translateObjectSignal('fan')
  readonly language = inject(LanguageService).language

  say(text: FanText): string {
    this.ready()
    return typeof text === 'string' ? text : this.transloco.translate(text.key, text.params)
  }

  key(key: string, params: Record<string, string> = {}): string {
    return this.say({ key, params })
  }

  count(value: number): string {
    return numberText(value, this.language())
  }

  /** Nobody is left without words: a hidden or a missing name says so. */
  name({ name, living }: { name: string; living: boolean }): string {
    return name.trim() || this.key(living ? 'thread.living' : 'thread.unnamed')
  }
}
