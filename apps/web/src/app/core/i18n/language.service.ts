import { DOCUMENT, Injectable, inject, signal } from '@angular/core'
import { TranslocoService } from '@jsverse/transloco'
import { DEFAULT_LANGUAGE, isLanguage, type Language } from '../../domain/language'

/** localStorage key of the chosen UI language. */
export const LANGUAGE_STORAGE_KEY = 'monkiroots:language'

/**
 * The active UI language: the stored choice, else Spanish. Keeps
 * `<html lang>` in step. Storage may be blocked: the choice then lasts for
 * this visit only.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly transloco = inject(TranslocoService)
  private readonly document = inject(DOCUMENT)
  private readonly current = signal<Language>(DEFAULT_LANGUAGE)

  readonly language = this.current.asReadonly()

  constructor() {
    this.apply(this.read())
  }

  choose(language: Language): void {
    this.apply(language)
    try {
      this.document.defaultView?.localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
    } catch {
      // Storage blocked: nothing to remember.
    }
  }

  private apply(language: Language): void {
    this.current.set(language)
    this.transloco.setActiveLang(language)
    this.document.documentElement.lang = language
  }

  private read(): Language {
    try {
      const stored = this.document.defaultView?.localStorage.getItem(LANGUAGE_STORAGE_KEY)
      return isLanguage(stored) ? stored : DEFAULT_LANGUAGE
    } catch {
      return DEFAULT_LANGUAGE
    }
  }
}
