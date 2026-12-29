import { Directive, TemplateRef, inject } from '@angular/core'

/**
 * What ends the main part of an `rt-split` on a desktop and the whole page on a phone, after
 * the side: `<ng-template rtSplitLast>…</ng-template>`. The split draws it once, where it is
 * seen, so that a reader and the Tab key meet it where the eye does.
 */
@Directive({ selector: 'ng-template[rtSplitLast]' })
export class RtSplitLastDirective {
  readonly content = inject<TemplateRef<unknown>>(TemplateRef)
}
