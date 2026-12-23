import { Injectable } from '@angular/core'
import { DefaultTranspiler, type TranspileParams } from '@jsverse/transloco'

/** A blank of a catalog text: `{{name}}`. */
const BLANK = /\{\{\s*(\w+)\s*\}\}/g

/**
 * Fills the blanks of a catalog text in one pass. What goes in a blank is
 * data (a name of the tree, a text somebody typed) and is never read again.
 * Transloco's own transpiler reads the result again until no braces are left,
 * so a name with braces changed, or never ended.
 *
 * A blank takes a parameter only, never another text of the catalog.
 */
@Injectable()
export class SinglePassTranspiler extends DefaultTranspiler {
  /** Lists and groups of texts go through the original, which calls this for each text. */
  override transpile(asked: TranspileParams): unknown {
    const { value, params = {} } = asked
    if (typeof value !== 'string') return super.transpile(asked)
    return value.replace(BLANK, (_, name: string) =>
      Object.hasOwn(params, name) ? String(params[name] ?? '') : ''
    )
  }
}
