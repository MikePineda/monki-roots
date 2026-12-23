import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { SurnameThreadView } from '../../core/tree/tree_view_models'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { SurnameTexts } from './surname_texts'
import { SurnameThreadBlock } from './surname_thread_block'

/** "How far back does my surname go?", for the viewer and for each grandparent, the longest first. */
@Component({
  selector: 'app-surname-threads-section',
  imports: [
    RtSectionComponent,
    RtStackComponent,
    RtTextDirective,
    SurnameThreadBlock,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-section [heading]="'surnames.threads.title' | transloco">
      <p rtText="lead" data-testid="surnames.longest">{{ sentence() }}</p>
      <rt-stack gap="lg">
        @for (thread of threads(); track thread.owner) {
          <app-surname-thread-block data-testid="surnames.thread" [thread]="thread" />
        }
      </rt-stack>
    </rt-section>
  `,
})
export class SurnameThreadsSection {
  private readonly texts = inject(SurnameTexts)

  readonly threads = input.required<readonly SurnameThreadView[]>()

  protected readonly sentence = computed(() => {
    const longest = this.threads().at(0)
    return longest?.surname
      ? this.texts.counted('surnames.threads.longest', longest.steps.length, {
          surname: longest.surname,
        })
      : this.texts.key('surnames.threads.none')
  })
}
