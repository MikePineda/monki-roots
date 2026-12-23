import { DOCUMENT, Injectable, inject, signal } from '@angular/core'
import { isTheme, type Theme } from '../../domain/theme'

/** localStorage key of an explicit theme (public/theme-boot.js reads it too). */
export const THEME_STORAGE_KEY = 'monkiroots:theme'

/**
 * The colour theme: an explicit choice is applied as `data-theme` on <html>
 * and remembered; `system` removes both, and src/tokens.css follows the
 * device. Storage may be blocked: the choice then lasts for this visit only.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT)
  private readonly current = signal<Theme>('system')

  readonly theme = this.current.asReadonly()

  constructor() {
    this.apply(this.read())
  }

  choose(theme: Theme): void {
    this.apply(theme)
    this.write(theme)
  }

  private apply(theme: Theme): void {
    this.current.set(theme)
    if (theme === 'system') {
      this.document.documentElement.removeAttribute('data-theme')
    } else {
      this.document.documentElement.setAttribute('data-theme', theme)
    }
  }

  private read(): Theme {
    try {
      const stored = this.document.defaultView?.localStorage.getItem(THEME_STORAGE_KEY)
      return isTheme(stored) ? stored : 'system'
    } catch {
      return 'system'
    }
  }

  private write(theme: Theme): void {
    try {
      const storage = this.document.defaultView?.localStorage
      if (theme === 'system') {
        storage?.removeItem(THEME_STORAGE_KEY)
      } else {
        storage?.setItem(THEME_STORAGE_KEY, theme)
      }
    } catch {
      // Storage blocked: nothing to remember.
    }
  }
}
