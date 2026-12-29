import { NgTemplateOutlet } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { EntryText } from '../../core/navigation/entry_text'
import { WayBack } from '../../core/navigation/way_back'
import { TreeStore } from '../../core/tree/tree.store'
import { treePath } from '../../domain/address/tree_path'
import { readSearchEntry, searchEntryText } from '../../domain/tree/search_entry'
import { PersonList } from '../../layouts/people/person_list'
import { SearchAnswers } from '../../layouts/search/search_answers'
import { settledText } from '../../layouts/search/settled_text'
import { SurnameChips } from '../../layouts/search/surname_chips'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtSearchHeadComponent } from '../../shared/ui/search-head/search-head.component'
import { RtSplitComponent } from '../../shared/ui/split/split.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextFieldComponent } from '../../shared/ui/text-field/text-field.component'

const SURNAMES_OFFERED = 6

/**
 * Anybody in the tree by name: `/t/:slug/buscar`. On a phone it is where the search of the
 * top line leads; on a desktop, every answer of the popover under it. Going back finds the
 * text and the answers as they were, which no address ever has.
 */
@Component({
  selector: 'app-search',
  imports: [
    NgTemplateOutlet,
    PersonList,
    RtCardComponent,
    RtSearchHeadComponent,
    RtSplitComponent,
    RtStackComponent,
    RtTextFieldComponent,
    SearchAnswers,
    SurnameChips,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      <rt-search-head
        [heading]="'search.title' | transloco"
        [cancelLabel]="'search.cancel' | transloco"
        (cancelled)="leave()"
      >
        <rt-text-field
          #field
          kind="search"
          data-testid="search.field"
          [label]="'search.label' | transloco"
          [clearLabel]="'search.clear' | transloco"
          [(value)]="text"
        />
      </rt-search-head>
      @if (asked() === '') {
        <rt-split kind="column">
          @if (hasRecent()) {
            <rt-card
              padding="rows"
              data-testid="search.recent"
              [label]="'search.recent' | transloco"
            >
              <app-person-list
                [persons]="recent.value() ?? []"
                [label]="'search.recent' | transloco"
              />
            </rt-card>
          } @else {
            <!-- With nobody beside them they are the first thing under the field. -->
            <ng-container [ngTemplateOutlet]="common" />
          }
          @if (hasRecent()) {
            <ng-container ngProjectAs="[rtSplitSide]" [ngTemplateOutlet]="common" />
          }
        </rt-split>
        <ng-template #common>
          @if (surnames.hasValue() && surnames.value().length > 0) {
            <rt-card data-testid="search.surnames" [label]="'search.surnames' | transloco">
              <app-surname-chips [surnames]="surnames.value()" (look)="text.set($event)" />
            </rt-card>
          }
        </ng-template>
      } @else {
        <app-search-answers
          [asked]="asked()"
          [all]="all()"
          (allAsked)="all.set(true)"
          (look)="text.set($event)"
        />
      }
    </rt-stack>
  `,
})
export default class SearchPage {
  private readonly store = inject(TreeStore)
  private readonly entry = inject(EntryText)
  private readonly wayBack = inject(WayBack)
  private readonly field = viewChild.required<RtTextFieldComponent>('field')

  /** What was here when this entry of the history was left, or what a link brought. */
  private readonly restored = readSearchEntry(this.entry.read())
  protected readonly text = signal(this.restored.text)
  protected readonly asked = settledText(this.text, () => this.restored.text)
  /** Another text begins with its closest answers. */
  protected readonly all = linkedSignal({
    source: this.asked,
    computation: (asked) => this.restored.all && asked === this.restored.text,
  })

  protected readonly recent = this.store.recentlySeen()
  protected readonly hasRecent = computed(
    () => this.recent.hasValue() && this.recent.value().length > 0
  )
  protected readonly surnames = this.store.commonSurnames(SURNAMES_OFFERED)

  constructor() {
    const navigation = inject(Router).currentNavigation()
    // Whoever pressed the search types at once; whoever comes back or reloads is left alone.
    const isAsked = navigation?.trigger === 'imperative' && navigation.previousNavigation !== null
    afterNextRender(() => {
      if (isAsked && this.restored.text === '') this.field().focus()
    })
    effect(() => this.entry.write(searchEntryText({ text: this.asked(), all: this.all() })))
  }

  protected leave(): void {
    this.wayBack.go(treePath(this.store.slug() ?? ''))
  }
}
