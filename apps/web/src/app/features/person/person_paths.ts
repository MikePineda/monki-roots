import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import type { PersonSheet } from '../../core/tree/tree_view_models'
import { LARGEST_IN_FIGURES, numberInWords } from '../../domain/number_in_words'
import { numberText } from '../../domain/number_text'
import type { Phrase } from '../../domain/phrase'
import { pluralKey } from '../../domain/plural_key'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import { RtDisclosureComponent } from '../../shared/ui/disclosure/disclosure.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { PathThread } from './path_thread'
import { branchWord } from '../../domain/tree/branch_words'
import { TreeStore } from '../../core/tree/tree.store'

/** How the viewer reaches an ancestor: the one path, or the shortest of several. */
@Component({
  selector: 'app-person-paths',
  providers: [PhraseTexts],
  imports: [
    PathThread,
    RtDisclosureComponent,
    RtListComponent,
    RtSectionComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-section data-testid="person.paths" [heading]="heading().key | transloco: heading().params">
      @if (paths().length === 1) {
        <app-path-thread
          [path]="paths()[0].steps"
          [branch]="paths()[0].branch"
          [label]="heading().key | transloco: heading().params"
        />
      } @else {
        <p rtText="label">
          {{ 'person.pathsWhy' | transloco }}
          @if (hasMore()) {
            {{ 'person.pathsShown' | transloco: { count: paths().length } }}
          }
        </p>
        <ul rt-list>
          @for (path of paths(); track $index) {
            <li>
              <rt-stack gap="sm">
                <button
                  rt-disclosure
                  type="button"
                  data-testid="person.through"
                  [branch]="path.slot"
                  [heading]="path.through.key | transloco: path.through.params"
                  [detail]="
                    path.lengthKey | transloco: { kinship: path.kinship, count: path.length }
                  "
                  [expanded]="$index === selected()"
                  (click)="choose.emit($index === selected() ? null : $index)"
                ></button>
                @if ($index === selected()) {
                  <app-path-thread
                    [path]="path.steps"
                    [branch]="path.branch"
                    [label]="path.through.key | transloco: path.through.params"
                  />
                }
              </rt-stack>
            </li>
          }
        </ul>
      }
    </rt-section>
  `,
})
export class PersonPaths {
  private readonly texts = inject(PhraseTexts)
  private readonly store = inject(TreeStore)
  private readonly language = this.texts.language

  readonly sheet = input.required<PersonSheet>()
  /** The open one of several; `null` when all are closed. */
  readonly selected = input.required<number | null>()
  readonly choose = output<number | null>()

  protected readonly hasMore = computed(
    () => this.sheet().pathCount > BigInt(this.sheet().examplePaths.length)
  )
  protected readonly heading = computed<Phrase>(() => {
    const { pathCount, givenName, name: fullName } = this.sheet()
    const name = givenName.trim() || fullName.trim()
    // A number in words asks for another preposition in Spanish.
    const isCountless = pathCount > LARGEST_IN_FIGURES
    const key = pathCount === 1n ? 'path' : isCountless ? 'countlessPaths' : 'paths'
    return {
      key: `person.${key}${name ? '' : 'Hidden'}`,
      params: { name, count: this.texts.say(numberInWords(pathCount, this.language())) },
    }
  })
  protected readonly paths = computed(() => {
    const language = this.language()
    const sides = this.store.viewerSides()
    const { examplePaths, pathGrandparents } = this.sheet()
    return examplePaths.map((steps, at) => {
      const grandparent = pathGrandparents[at]
      const branch = grandparent?.branch ?? null
      const length = steps.length - 1
      return {
        steps,
        branch,
        slot: branch && GRANDPARENT_SLOTS[branch],
        through: throughPhrase(
          grandparent?.givenName.trim() ?? '',
          branch && branchWord(branch, sides),
          pathGrandparents.slice(0, at).some((earlier) => earlier?.branch === branch)
        ),
        kinship: steps[length].kinship[language],
        length: numberText(length, language),
        lengthKey: pluralKey('person.pathLength', length, language),
      }
    })
  })
}

/** The second path of a grandparent is "another line": two rows never say the same. */
function throughPhrase(name: string, branch: string | null, isRepeated: boolean): Phrase {
  if (branch === null) return { key: 'person.directly', params: {} }
  if (isRepeated) {
    return { key: `person.throughAgain${name ? '' : 'Hidden'}`, params: name ? { name } : {} }
  }
  return name
    ? { key: `person.through.${branch}`, params: { name } }
    : { key: `person.throughHidden.${branch}`, params: {} }
}
