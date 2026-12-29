import { Directive, TemplateRef, inject } from '@angular/core'

/**
 * The choice of language of the first visit, as a template: `rt-first-visit-frame` draws it
 * once, where the screen has it. `<ng-template rtFirstVisitLanguage>…</ng-template>`.
 */
@Directive({ selector: 'ng-template[rtFirstVisitLanguage]' })
export class RtFirstVisitLanguageDirective {
  readonly words = inject<TemplateRef<unknown>>(TemplateRef)
}
