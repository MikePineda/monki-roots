import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import type { SurnameThreadView } from '../../core/tree/tree_view_models'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { SurnameTexts } from './surname_texts'
import { SurnameThreadBlock } from './surname_thread_block'

/** "How far back does my surname go?", for the viewer and for each grandparent, the longest first. */
@Component({
  selector: 'app-surname-threads-section',
  imports: [RtStackComponent, RtTextDirective, SurnameThreadBlock],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="md">
      <p rtText="lead" data-testid="surnames.longest">{{ sentence() }}</p>
      <rt-stack gap="md">
        @for (thread of threads(); track thread.owner) {
          <app-surname-thread-block data-testid="surnames.thread" [thread]="thread" />
        }
      </rt-stack>
    </rt-stack>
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
