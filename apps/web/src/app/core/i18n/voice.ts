import { Injectable, signal } from '@angular/core'

/**
 * To whom the texts of the app speak: to somebody whose family the tree is, or of the tree,
 * to whoever sees it from the place of a person they are not. Then a text that has a twin
 * under `ofTree` in the catalogs is said with it (`SinglePassTranspiler`).
 * `LanguageService.speakOfTheTree` changes it.
 */
@Injectable({ providedIn: 'root' })
export class Voice {
  readonly ofTheTree = signal(false)
}
