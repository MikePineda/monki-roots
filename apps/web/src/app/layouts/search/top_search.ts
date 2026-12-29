import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { NavigationStart, Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { entryTextState } from '../../core/navigation/entry_text'
import { TreeStore } from '../../core/tree/tree.store'
import { SEARCH_PATH, treePath } from '../../domain/address/tree_path'
import { readSearchText } from '../../domain/tree/search_text'
import { searchEntryText } from '../../domain/tree/search_entry'
import { RtSearchBoxComponent } from '../../shared/ui/search-box/search-box.component'
import { SearchAnswers } from './search_answers'
import { settledText } from './settled_text'

/**
 * The search of the top line of a desktop: the closest answers in a popover under the field,
 * on any page. What was typed goes as soon as somebody goes to another page, and is in no
 * address: the page that searches gets it beside its own.
 */
@Component({
  selector: 'app-top-search',
  imports: [RtSearchBoxComponent, SearchAnswers, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-search-box
      data-testid="topSearch"
      [label]="'nav.search' | transloco"
      [shortLabel]="'nav.searchShort' | transloco"
      [resultsLabel]="'search.results' | transloco"
      [keyLabel]="'nav.key' | transloco"
      [closeLabel]="'search.close' | transloco"
      [keysLabel]="'search.keys' | transloco"
      [(text)]="text"
      [(open)]="open"
      (submitted)="seeAll($event)"
    >
      @if (asked() !== '') {
        <app-search-answers [asked]="asked()" [opensPage]="true" (look)="text.set($event)" />
      }
    </rt-search-box>
  `,
})
export class TopSearch {
  private readonly store = inject(TreeStore)
  private readonly router = inject(Router)

  protected readonly text = signal('')
  protected readonly open = signal(false)
  protected readonly asked = settledText(this.text, () => '')
  private readonly page = computed(() => `${treePath(this.store.slug() ?? '')}/${SEARCH_PATH}`)

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!(event instanceof NavigationStart)) return
      this.open.set(false)
      this.text.set('')
    })
  }

  /** What was typed, or nothing yet: the page offers where to begin. */
  protected seeAll(typed: string): void {
    const text = searchEntryText({ text: readSearchText(typed), all: true })
    void this.router.navigateByUrl(this.page(), { state: text === '' ? {} : entryTextState(text) })
  }
}
