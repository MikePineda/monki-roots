import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  type WritableSignal,
  viewChild,
} from '@angular/core'
import { Router, RouterLink } from '@angular/router'
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco'
import { LanguageService } from '../../core/i18n/language.service'
import { PortraitStore } from '../../core/portrait/portrait.store'
import { TreeStore } from '../../core/tree/tree.store'
import type { PersonSheet } from '../../core/tree/tree_view_models'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { ancestorShareCard } from '../../domain/sharing/ancestor_share_card'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import { kinshipSentence } from '../../domain/tree/kinship_phrase'
import { personYears } from '../../domain/tree/person_line'
import { birthMoment } from '../../domain/tree/birth_moment'
import { fanPath, MAP_PATH, TIMELINE_PATH, treePath } from '../../domain/address/tree_path'
import { withinRange } from '../../domain/timeline/starting_year'
import { countryName } from '../../domain/fan/country_name'
import { placeNote } from '../../domain/tree/place_note'
import { writtenPlacePhrase, type WrittenPlace } from '../../domain/tree/written_place'
import { yearText } from '../../domain/year_text'
import { BackButton } from '../../layouts/people/back_button'
import { ShareButton } from '../../layouts/sharing/share_button'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtLegendMarkerComponent } from '../../shared/ui/legend-marker/legend-marker.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPersonHeaderComponent } from '../../shared/ui/person-header/person-header.component'
import { RtPortraitComponent } from '../../shared/ui/portrait/portrait.component'
import { RtRunningHeadComponent } from '../../shared/ui/running-head/running-head.component'
import { RtSheetComponent } from '../../shared/ui/sheet/sheet.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { DescendantInvitationSheet } from './descendant_invitation_sheet'
import { InvitationSheet } from './invitation_sheet'
import { PersonFamily } from './person_family'
import { PersonPaths } from './person_paths'

/** What the tree says about one person, seen by the viewer. */
@Component({
  selector: 'app-person-view',
  imports: [
    BackButton,
    DescendantInvitationSheet,
    InvitationSheet,
    PersonFamily,
    PersonPaths,
    RouterLink,
    RtButtonComponent,
    RtIconComponent,
    RtLegendMarkerComponent,
    RtListComponent,
    RtListRowComponent,
    RtNoteComponent,
    RtPersonHeaderComponent,
    RtPortraitComponent,
    RtRunningHeadComponent,
    RtSheetComponent,
    RtStackComponent,
    ShareButton,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let name =
      sheet().name.trim() || ((sheet().living ? 'thread.living' : 'thread.unnamed') | transloco);
    @let portraitAlt =
      sheet().name.trim()
        ? ('person.portrait' | transloco: { name: sheet().name.trim() })
        : ('person.portraitUnnamed' | transloco);
    <rt-running-head
      data-testid="person.runningHead"
      [text]="name"
      [kind]="legendary() ? 'legendary' : 'name'"
      [after]="header()"
    >
      <app-back-button rtRunningHeadBack testId="person.backAgain" />
    </rt-running-head>
    <rt-stack gap="lg" [dimmed]="enlarged() || inviting() || invitingDescendant()">
      <rt-person-header
        data-testid="person.header"
        [name]="name"
        [lines]="lines()"
        [relation]="relation().key | transloco: relation().params"
        [branch]="slot()"
        [legendary]="legendary()"
        [portrait]="portrait()"
        [portraitAlt]="portraitAlt"
        (enlarge)="enlarged.set(true)"
      >
        @if (sheet().living) {
          <rt-note
            icon="lock"
            data-testid="person.living"
            [text]="'person.livingHidden' | transloco"
          />
        } @else if (legendary()) {
          <rt-legend-marker
            data-testid="person.reliability"
            [heading]="'person.legendTitle' | transloco"
            [text]="'person.legendText' | transloco"
          />
        } @else if (sheet().reliability === 'documented') {
          <rt-note
            icon="scroll-text"
            data-testid="person.reliability"
            [text]="sourcesKey() | transloco: { count: sources() }"
          />
        } @else {
          <rt-note
            icon="file-question-mark"
            data-testid="person.reliability"
            [text]="
              (sheet().sourceCount === null ? 'person.uncounted' : 'person.unsourced') | transloco
            "
          />
        }
        @for (note of placeNotes(); track note) {
          <rt-note icon="map" [attr.data-testid]="note" [text]="note | transloco" />
        }
      </rt-person-header>
      @if (shareable(); as card) {
        <rt-stack direction="row">
          <app-share-button data-testid="person.share" [card]="card" />
        </rt-stack>
      }
      <rt-stack direction="row">
        @if (sheet().living) {
          <button
            rt-button
            type="button"
            variant="text"
            aria-haspopup="dialog"
            data-testid="person.invite"
            (click)="invite($event)"
          >
            <rt-icon name="share-2" />
            {{ 'person.invite.action' | transloco }}
          </button>
        }
        <!-- Whoever descends from this person and is not in the tree: the dead have descendants too. -->
        @if (store.takesOutsiders()) {
          <button
            rt-button
            type="button"
            variant="text"
            aria-haspopup="dialog"
            data-testid="person.inviteDescendant"
            (click)="invite($event, invitingDescendant)"
          >
            <rt-icon name="users" />
            {{ 'person.inviteDescendant.action' | transloco }}
          </button>
        }
      </rt-stack>
      @if (sheet().kinship.value.kind === 'ancestor' && sheet().examplePaths.length > 0) {
        <app-person-paths
          [sheet]="sheet()"
          [selected]="selectedPath()"
          (choose)="choosePath.emit($event)"
        />
      }
      <app-person-family [sheet]="sheet()" />
      <ul rt-list>
        <li>
          <a
            rt-list-row
            icon="target"
            data-testid="person.fan"
            [routerLink]="fan()"
            [heading]="'person.seeFan' | transloco"
          ></a>
        </li>
        @if (timeline(); as timeline) {
          <li>
            <a
              rt-list-row
              icon="hourglass"
              data-testid="person.timeline"
              [routerLink]="timeline.path"
              [queryParams]="timeline.query"
              [heading]="'person.seeTimeline' | transloco"
              [detail]="timeline.year"
            ></a>
          </li>
        }
        @if (map(); as map) {
          <li>
            <a
              rt-list-row
              icon="map"
              data-testid="person.map"
              [routerLink]="map.path"
              [queryParams]="map.query"
              [heading]="'person.seeMap' | transloco"
              [detail]="
                map.approximate
                  ? ('fan.aboutCountry' | transloco: { country: map.country })
                  : map.country
              "
            ></a>
          </li>
        }
      </ul>
      @if (store.viewer() !== sheet().id) {
        <button rt-button type="button" data-testid="person.seeAs" (click)="seeAs()">
          {{ 'person.seeAs' | transloco }}
        </button>
      }
    </rt-stack>
    @if (sheet().living) {
      <app-invitation-sheet [personId]="sheet().id" [(open)]="inviting" />
    }
    @if (hasDescendantSheet()) {
      <app-descendant-invitation-sheet [person]="sheet()" [(open)]="invitingDescendant" />
    }
    @if (portrait(); as portrait) {
      <rt-sheet
        data-testid="person.portraitSheet"
        [heading]="name"
        [closeLabel]="'more.dismiss' | transloco"
        [(open)]="enlarged"
      >
        @if (enlarged()) {
          <rt-portrait
            size="full"
            [alt]="portraitAlt"
            [source]="portrait"
            (lost)="enlarged.set(false)"
          />
        }
      </rt-sheet>
    }
  `,
})
export class PersonView {
  protected readonly store = inject(TreeStore)
  private readonly portraits = inject(PortraitStore)
  private readonly router = inject(Router)
  private readonly transloco = inject(TranslocoService)
  private readonly language = inject(LanguageService).language

  readonly sheet = input.required<PersonSheet>()
  readonly selectedPath = input.required<number | null>()
  readonly choosePath = output<number | null>()

  protected readonly portrait = computed(() => this.portraits.of(this.sheet().id))
  private readonly portraitAddress = computed(() => this.portrait()?.src)
  /** Closed again when the image is another one, or none. */
  protected readonly enlarged = linkedSignal({
    source: this.portraitAddress,
    computation: () => false,
  })

  private readonly tellable = this.store.cardAncestor(() =>
    this.sheet().living || this.sheet().kinship.value.kind !== 'ancestor'
      ? undefined
      : this.sheet().id
  )
  /** An ancestor who died; for anybody else there is nothing to press. */
  protected readonly shareable = computed(() => {
    const ancestor = this.tellable.hasValue() ? this.tellable.value() : null
    return ancestor && ancestorShareCard(ancestor, this.language())
  })

  protected readonly legendary = computed(() => this.sheet().reliability === 'legendary')
  private readonly branch = computed(() => this.sheet().pathGrandparents.at(0)?.branch ?? null)
  protected readonly slot = computed(() => {
    const branch = this.branch()
    return branch && GRANDPARENT_SLOTS[branch]
  })
  protected readonly relation = computed(() =>
    kinshipSentence(
      this.sheet().kinship,
      { branch: this.branch(), legendary: this.legendary() },
      this.language()
    )
  )
  /** The viewer's own has no id in its address. */
  protected readonly fan = computed(() => {
    const { id } = this.sheet()
    return fanPath(this.store.slug() ?? '', id === this.store.viewer() ? undefined : id)
  })
  protected readonly header = viewChild(RtPersonHeaderComponent)

  private readonly born = computed(() => birthMoment(this.sheet()))
  private readonly times = this.store.timeline(() => this.born().year !== null)
  /** Only when the timeline reaches that year: it would open at another one. */
  protected readonly timeline = computed(() => {
    const { year } = this.born()
    const range = this.times.hasValue() ? this.times.value().range : null
    const isReached =
      year !== null &&
      range !== null &&
      withinRange(year.year, { from: range.from.year, to: range.to }) === year.year
    return (
      isReached && {
        path: `${treePath(this.store.slug() ?? '')}/${TIMELINE_PATH}`,
        query: { year: year.year },
        year: yearText(year, this.language()),
      }
    )
  })
  private readonly births = this.store.bornInCountry(() => {
    const { country } = this.born()
    return country === null ? undefined : { countryCode: country.code, century: null, page: 0 }
  })
  /** Only when an ancestor of the viewer was born there: the map knows no other country. */
  protected readonly map = computed(() => {
    const { country } = this.born()
    const isOnTheMap = this.births.hasValue() && this.births.value().total > 0
    return (
      country !== null &&
      isOnTheMap && {
        path: `${treePath(this.store.slug() ?? '')}/${MAP_PATH}`,
        query: { country: country.code },
        country: countryName(country.code, this.language()),
        approximate: country.approximate,
      }
    )
  })
  protected readonly sources = computed(() =>
    numberText(this.sheet().sourceCount ?? 0, this.language())
  )
  protected readonly sourcesKey = computed(() =>
    pluralKey('person.documented', this.sheet().sourceCount ?? 0, this.language())
  )

  /** Why a place is not taken as it was written, once for each reason. */
  protected readonly placeNotes = computed(() => {
    const { birth, death } = this.sheet()
    return new Set([birth, death].flatMap((event) => placeNote(event) ?? []))
  })
  protected readonly lines = computed(() => {
    const { birth, death, year, living } = this.sheet()
    const dated = { birth: birth?.dated ?? null, death: death?.dated ?? null, year, living }
    const place = (key: string, written: WrittenPlace | null = null) => {
      const phrase = writtenPlacePhrase(written, this.language())
      if (phrase === null) return []
      const name =
        typeof phrase === 'string'
          ? phrase
          : this.transloco.translate<string>(phrase.key, phrase.params)
      return [{ key, params: { place: name } }]
    }
    return [
      ...personYears(dated, this.language()),
      ...place('person.bornIn', birth?.writtenPlace),
      ...place('person.diedIn', death?.writtenPlace),
    ].map(({ key, params }) => this.transloco.translate(key, params))
  })

  /** Only a living person is invited: nobody else can open a link. */
  protected readonly inviting = signal(false)

  /** Anybody has descendants whom the tree does not have. */
  protected readonly invitingDescendant = signal(false)
  /** Made when it is first asked for, and kept: closed, it gives the focus back from where it is. */
  protected readonly hasDescendantSheet = linkedSignal<boolean, boolean>({
    source: this.invitingDescendant,
    computation: (isOpen, before) => isOpen || (before?.value ?? false),
  })

  protected invite(press: Event, sheet: WritableSignal<boolean> = this.inviting): void {
    // Safari does not focus a button that is pressed, and the sheet gives the focus back.
    if (press.currentTarget instanceof HTMLElement) press.currentTarget.focus()
    sheet.set(true)
  }

  protected seeAs(): void {
    if (this.store.chooseViewer(this.sheet().id)) {
      void this.router.navigateByUrl(treePath(this.store.slug() ?? ''))
    }
  }
}
