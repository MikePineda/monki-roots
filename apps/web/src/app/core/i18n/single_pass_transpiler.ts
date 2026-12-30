import { Injectable, inject } from '@angular/core'
import { DefaultTranspiler, type TranspileParams } from '@jsverse/transloco'
import { ofTheTree } from '../../domain/of_the_tree'
import { Voice } from './voice'

/** A blank of a catalog text: `{{name}}`. */
const BLANK = /\{\{\s*(\w+)\s*\}\}/g

/**
 * Fills the blanks of a catalog text in one pass. What goes in a blank is
 * data (a name of the tree, a text somebody typed) and is never read again.
 * Transloco's own transpiler reads the result again until no braces are left,
 * so a name with braces changed, or never ended.
 *
 * A blank takes a parameter only, never another text of the catalog.
 *
 * To whoever sees the tree from the place of a person they are not, a text that speaks to
 * its reader is said with its twin, which speaks of the tree (`Voice`).
 */
@Injectable()
export class SinglePassTranspiler extends DefaultTranspiler {
  private readonly voice = inject(Voice)

  /** Lists and groups of texts go through the original, which calls this for each text. */
  override transpile(asked: TranspileParams): unknown {
    const { params = {}, translation, key } = asked
    if (typeof asked.value !== 'string') return super.transpile(asked)
    const twin: unknown = this.voice.ofTheTree() ? translation[ofTheTree(key)] : undefined
    const value = typeof twin === 'string' ? twin : asked.value
    return value.replace(BLANK, (_, name: string) =>
      Object.hasOwn(params, name) ? String(params[name] ?? '') : ''
    )
  }
}
