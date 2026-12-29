import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TranslocoPipe } from '@jsverse/transloco'
import { PreferencesComponent } from '../../layouts/preferences/preferences'
import { RtAppFrameComponent } from '../../shared/ui/app-frame/app-frame.component'
import { RtBottomNavComponent } from '../../shared/ui/bottom-nav/bottom-nav.component'
import {
  RtBranchPickerComponent,
  type BranchOption,
} from '../../shared/ui/branch-picker/branch-picker.component'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import type { Destination } from '../../shared/ui/destination/destination'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtModeTabsComponent } from '../../shared/ui/mode-tabs/mode-tabs.component'
import { RtMoreOptionsComponent } from '../../shared/ui/more-options/more-options.component'
import { RtPageHeadComponent } from '../../shared/ui/page-head/page-head.component'
import { RtRailComponent } from '../../shared/ui/rail/rail.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { RtSearchBoxComponent } from '../../shared/ui/search-box/search-box.component'
import { RtTopLineComponent, type TopLineWho } from '../../shared/ui/top-line/top-line.component'
import { RtWhoComponent } from '../../shared/ui/who/who.component'

const CASES = ['you', 'outside', 'looking', 'watching'] as const
type Case = (typeof CASES)[number]

/**
 * The navigation of the app in its frame, with nobody's tree behind it: the rail or the
 * bottom navigation, the top line in each of its four cases, the head of a page with its
 * tabs and "Más opciones", and the branches (`/__kit/navigation`, development only).
 * Every person here is invented.
 */
@Component({
  selector: 'app-kit-navigation',
  imports: [
    PreferencesComponent,
    RtAppFrameComponent,
    RtBottomNavComponent,
    RtBranchPickerComponent,
    RtButtonComponent,
    RtCardComponent,
    RtListComponent,
    RtListRowComponent,
    RtModeTabsComponent,
    RtMoreOptionsComponent,
    RtPageHeadComponent,
    RtRailComponent,
    RtSegmentedControlComponent,
    RtStackComponent,
    RtTextDirective,
    RtSearchBoxComponent,
    RtTopLineComponent,
    RtWhoComponent,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-app-frame [skipLabel]="'nav.skip' | transloco">
      <rt-rail
        rtFrameRail
        [label]="'nav.label' | transloco"
        [treeLabel]="'nav.tree' | transloco"
        treeName="Familia Montefrío"
        [items]="destinations()"
        [note]="'nav.private' | transloco"
      />
      <rt-top-line
        rtFrameTopLine
        youLink="/__kit"
        searchLink="/__kit"
        [who]="who()"
        [news]="
          hasNews() ? { count: '3', label: ('inbox.new.other' | transloco: { count: 3 }) } : null
        "
        [youLabel]="'topLine.settings' | transloco"
        [searchShort]="'nav.searchShort' | transloco"
        (act)="case.set('you')"
      >
        <rt-search-box
          rtTopLineSearch
          [label]="'nav.search' | transloco"
          [shortLabel]="'nav.searchShort' | transloco"
          [resultsLabel]="'search.results' | transloco"
          [keyLabel]="'nav.key' | transloco"
          [closeLabel]="'search.close' | transloco"
          [keysLabel]="'search.keys' | transloco"
        />
      </rt-top-line>
      <rt-stack fill gap="lg">
        <rt-page-head
          [heading]="'kitLayout.navigation.title' | transloco"
          [lead]="'kitLayout.navigation.lead' | transloco"
        >
          <rt-more-options
            rtPageHeadOptions
            [label]="'nav.moreOptions' | transloco"
            [(open)]="options"
          >
            <rt-card padding="rows">
              <ul rt-list>
                <li>
                  <button
                    rt-list-row
                    type="button"
                    kind="setting"
                    icon="share-2"
                    data-testid="kitLayout.share"
                    [heading]="'share.action' | transloco"
                    (click)="options.set(false)"
                  ></button>
                </li>
              </ul>
            </rt-card>
          </rt-more-options>
          <rt-mode-tabs
            rtPageHeadModes
            testId="kitLayout.modes"
            [label]="'nav.modes' | transloco: { destination: ('nav.people' | transloco) }"
            [tabs]="modes()"
            [columns]="2"
            [(value)]="mode"
          />
        </rt-page-head>
        <app-preferences scope="shell" />
        <rt-stack gap="sm">
          <h2 rtText="label">{{ 'kitLayout.navigation.who' | transloco }}</h2>
          <rt-segmented-control
            testId="kitLayout.case"
            [label]="'kitLayout.navigation.who' | transloco"
            [options]="cases()"
            [(value)]="case"
          />
          <button
            rt-button
            type="button"
            data-testid="kitLayout.news"
            [attr.aria-pressed]="hasNews()"
            (click)="hasNews.set(!hasNews())"
          >
            {{ 'kitLayout.navigation.news' | transloco }}
          </button>
        </rt-stack>
        <rt-card data-testid="kitLayout.who" [label]="'you.who.heading' | transloco">
          <rt-who
            [face]="who().face ?? null"
            [icon]="who().icon ?? 'user'"
            [label]="who().label"
            [name]="who().name"
            [detail]="'you.who.fromYou' | transloco"
            [action]="'you.who.change' | transloco"
          />
        </rt-card>
        <rt-branch-picker
          testId="kitLayout.branch"
          [label]="'thread.question' | transloco"
          [summary]="'kitLayout.navigation.branch' | transloco: { name: branch() }"
          [options]="branches()"
          [(value)]="branch"
        />
      </rt-stack>
      <rt-bottom-nav rtFrameNav [label]="'nav.label' | transloco" [items]="destinations()" />
    </rt-app-frame>
  `,
})
export default class NavigationPage {
  private readonly texts = inject(PhraseTexts)

  protected readonly case = signal<Case>('you')
  protected readonly hasNews = signal(false)
  protected readonly mode = signal('fan')
  protected readonly options = signal(false)
  protected readonly branch = signal<string | null>('Aurelio')

  /** The first one is this page; the others lead back to the kit. */
  protected readonly destinations = computed<Destination[]>(() => [
    this.place('home', 'house', '/__kit/navigation'),
    this.place('people', 'users', '/__kit'),
    this.place('places', 'map', '/__kit'),
    this.place('time', 'hourglass', '/__kit'),
    this.place('surnames', 'signature', '/__kit'),
  ])

  protected readonly modes = computed(() =>
    ['fan', 'familyTree', 'sky', 'list'].map((value) => ({
      value,
      label: this.texts.key(`nav.mode.${value}`),
    }))
  )

  protected readonly cases = computed(() =>
    CASES.map((value) => ({ value, label: this.texts.key(`kitLayout.navigation.case.${value}`) }))
  )

  protected readonly branches = computed<BranchOption<string>[]>(() => [
    { value: 'Aurelio', label: 'Aurelio', branch: 1, detail: this.generations(76) },
    { value: 'Obdulia', label: 'Obdulia', branch: 2, detail: this.generations(31) },
    { value: 'Fermín', label: 'Fermín', branch: 3, detail: this.generations(22) },
    {
      ...{ value: 'Clotilde', label: 'Clotilde', branch: 4, disabled: true },
      detail: this.texts.key('thread.unknown'),
    },
  ])

  protected readonly who = computed<TopLineWho>(() => {
    const say = (key: string, params = {}) => this.texts.key(`topLine.${key}`, params)
    const face = { initials: 'AM', branch: 1 as const, you: true }
    switch (this.case()) {
      case 'you':
        return {
          ...{ face, short: say('you'), shortDetail: 'Aldara' },
          ...{ label: say('youAre'), name: 'Aldara Montefrío' },
        }
      case 'outside':
        return {
          ...{ icon: 'user', short: say('you'), label: say('youAre') },
          name: say('outside.1', { names: 'Aurelio Montefrío' }),
        }
      case 'looking':
        return {
          ...{ face: { initials: 'FV', branch: 3 }, short: say('as', { name: 'Fermín' }) },
          ...{ label: say('seeingAs'), name: 'Fermín Valdeluna', action: say('back') },
          strip: { text: say('strip', { name: 'Fermín' }), action: say('back') },
        }
      case 'watching':
        return {
          ...{ icon: 'eye', short: say('watching'), label: say('watchingFrom') },
          ...{ name: 'Aldara Montefrío', action: say('say') },
        }
    }
  })

  private place(id: string, icon: Destination['icon'], path: string): Destination {
    return {
      ...{ id, icon, path, exact: true },
      label: this.texts.key(`nav.${id}`),
      question: this.texts.key(`nav.question.${id}`),
    }
  }

  private generations(count: number): string {
    return this.texts.key('kit.generationsShort', { count: `${count}` })
  }
}
