import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
import { NewNotes } from '../../core/visitor/new_notes'
import { SEARCH_PATH, treePath, WHO_PATH, YOU_PATH } from '../../domain/address/tree_path'
import { newsWords } from '../../domain/inbox/news_words'
import { RtTopLineComponent, type TopLineWho } from '../../shared/ui/top-line/top-line.component'
import { viewerWords } from '../people/viewer_words'
import { TopSearch } from '../search/top_search'

/**
 * The top line of the pages of a tree: who looks, in the words of each of the four who can,
 * the way back for whoever sees the tree as another person, and the search.
 */
@Component({
  selector: 'app-top-line',
  imports: [RtTopLineComponent, TopSearch, TranslocoPipe],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-top-line
      [who]="who()"
      [youLink]="links().you"
      [youLabel]="'topLine.settings' | transloco"
      [searchLink]="links().search"
      [searchShort]="'nav.searchShort' | transloco"
      [searching]="searching()"
      [news]="news()"
      (act)="act()"
    >
      <app-top-search rtTopLineSearch />
    </rt-top-line>
  `,
})
export class TopLine {
  private readonly gate = inject(TreeGate)
  private readonly store = inject(TreeStore)
  private readonly router = inject(Router)
  private readonly texts = inject(PhraseTexts)
  private readonly words = viewerWords()
  private readonly newNotes = inject(NewNotes)

  /** The page on screen is the one that searches. */
  readonly searching = input(false)

  protected readonly links = computed(() => {
    const tree = treePath(this.store.slug() ?? '')
    return {
      you: `${tree}/${YOU_PATH}`,
      search: `${tree}/${SEARCH_PATH}`,
      who: `${tree}/${WHO_PATH}`,
    }
  })

  /** How many notes wait, for whoever keeps the tree; a guest has no such count. */
  protected readonly news = computed(() => {
    const words = newsWords(this.newNotes.count(), this.texts.language())
    return words && { count: words.count, label: this.texts.say(words.phrase) }
  })

  protected readonly who = computed<TopLineWho>(() => {
    const words = this.words()
    const say = (key: string, params = {}) => this.texts.key(`topLine.${key}`, params)
    // Until the tree says who looks: the place of the words, and nobody's name.
    if (words === null) return { icon: 'user', short: say('you'), label: '', name: '' }
    const { kind, face, name, givenName } = words
    switch (kind) {
      case 'you':
        return {
          ...{ face, icon: 'user', short: say('you'), shortDetail: givenName || undefined },
          ...{ label: say('youAre'), name },
        }
      case 'outside':
        return { icon: 'user', short: say('you'), label: say('youAre'), name }
      case 'looking': {
        const short = givenName || name
        return {
          ...{ face, icon: 'user', short: say('as', { name: short }), label: say('seeingAs') },
          ...{ name, action: say('back') },
          strip: { text: say('strip', { name: short }), action: say('back') },
        }
      }
      case 'watching':
        // Whoever came by a link did say who they are: the tree has no place for them yet.
        if (this.gate.isGuest()) {
          return { icon: 'user', short: say('you'), label: say('drawnFrom'), name }
        }
        return {
          ...{ icon: 'eye', short: say('watching'), label: say('watchingFrom') },
          ...{ name, action: say('say') },
        }
    }
  })

  /** Back to oneself for whoever looks as another person; to the question for whoever only looks. */
  protected act(): void {
    if (this.store.whoLooks() === 'looking') this.store.lookAsYourself()
    else void this.router.navigateByUrl(this.links().who)
  }
}
