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
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { PortraitStore } from '../../core/portrait/portrait.store'
import { TreeStore } from '../../core/tree/tree.store'
import type { PersonSheet } from '../../core/tree/tree_view_models'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { lifespanPhrase } from '../../domain/thread/lifespan_phrase'
import { kinshipSentence } from '../../domain/tree/kinship_phrase'
import { personYears } from '../../domain/tree/person_line'
import { birthMoment } from '../../domain/tree/birth_moment'
import { fanPath, MAP_PATH, TIMELINE_PATH, treePath } from '../../domain/address/tree_path'
import { withinRange } from '../../domain/timeline/starting_year'
import { countryName } from '../../domain/fan/country_name'
import { placeNote } from '../../domain/tree/place_note'
import { writtenPlacePhrase, type WrittenPlace } from '../../domain/tree/written_place'
import { yearText } from '../../domain/year_text'
import { shortenedWay } from '../../domain/tree/shortened_way'
import { BackButton } from '../../layouts/people/back_button'
import { personFaces } from '../../layouts/people/person_faces'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtDialogComponent } from '../../shared/ui/dialog/dialog.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtLegendMarkerComponent } from '../../shared/ui/legend-marker/legend-marker.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPersonHeaderComponent } from '../../shared/ui/person-header/person-header.component'
import { RtPortraitComponent } from '../../shared/ui/portrait/portrait.component'
import { RtRunningHeadComponent } from '../../shared/ui/running-head/running-head.component'
import { RtSplitLastDirective } from '../../shared/ui/split/split-last.directive'
import { RtSplitComponent } from '../../shared/ui/split/split.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { DescendantInvitationSheet } from './descendant_invitation_sheet'
import { InvitationSheet } from './invitation_sheet'
import { PersonFamily } from './person_family'
import { PersonPaths } from './person_paths'

/**
 * What the tree says about one person, seen by the viewer. A phone reads who they are, their
 * family, then what is known of them; a desktop has the family beside the rest.
 */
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
    RtCardComponent,
    RtDialogComponent,
    RtIconComponent,
    RtLegendMarkerComponent,
    RtListComponent,
    RtListRowComponent,
    RtNoteComponent,
    RtPersonHeaderComponent,
    RtPortraitComponent,
    RtRunningHeadComponent,
    RtSplitComponent,
    RtSplitLastDirective,
    RtStackComponent,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let name = faces.nameOf(sheet());
    @let portraitAlt =
      sheet().name.trim()
        ? ('person.portrait' | transloco: { name: sheet().name.trim() })
        : ('person.portraitUnnamed' | transloco);
    <rt-running-head
      data-testid="person.runningHead"
      [text]="name"
      [kind]="legendary() ? 'legendary' : 'name'"
      [after]="header()"
      [wide]="true"
    >
      <app-back-button rtRunningHeadBack testId="person.backAgain" />
    </rt-running-head>
    <rt-split kind="person">
      <rt-person-header
        data-testid="person.header"
        [name]="name"
        [face]="face()"
        [lines]="lines()"
        [relation]="relation().key | transloco: relation().params"
        [branch]="branch()"
        [way]="way()"
        [legendary]="legendary()"
        [portraitAlt]="portraitAlt"
        (enlarge)="enlarged.set(true)"
      >
        @if (sheet().living && store.withholdsLiving()) {
          <rt-note
            icon="lock"
            tone="plain"
            data-testid="person.living"
            [text]="'person.livingHidden' | transloco"
          />
        }
      </rt-person-header>
      <rt-stack direction="row" gap="sm">
        <a rt-button variant="primary" data-testid="person.fan" [routerLink]="fan()">
          <rt-icon name="target" />
          {{ 'person.seeFan' | transloco }}
        </a>
        @if (sheet().living) {
          <button
            rt-button
            type="button"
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
            aria-haspopup="dialog"
            data-testid="person.inviteDescendant"
            (click)="invite($event, invitingDescendant)"
          >
            <rt-icon name="user-plus" />
            {{ 'person.inviteDescendant.action' | transloco }}
          </button>
        }
      </rt-stack>
      <app-person-family rtSplitSide [sheet]="sheet()" />
      <!-- After the family on a phone; on a desktop under who they are, beside it. -->
      <ng-template rtSplitLast>
        @if (sheet().kinship.value.kind === 'ancestor' && sheet().examplePaths.length > 0) {
          <app-person-paths
            [sheet]="sheet()"
            [selected]="selectedPath()"
            (choose)="choosePath.emit($event)"
          />
        }
        <!-- Of the living only what is there to say: the sources that a tree shows of them. -->
        @if (!sheet().living || isDocumented()) {
          @if (legendary()) {
            <rt-legend-marker
              data-testid="person.reliability"
              [heading]="'person.legendTitle' | transloco"
              [text]="'person.legendText' | transloco"
            />
          } @else if (isDocumented()) {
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
        }
        @for (note of placeNotes(); track note) {
          <rt-note icon="map" tone="plain" [attr.data-testid]="note" [text]="note | transloco" />
        }
        @if (timeline() || map() || canSeeAs()) {
          <rt-card padding="rows" data-testid="person.more" [label]="'person.more' | transloco">
            <ul rt-list>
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
              @if (canSeeAs()) {
                <li>
                  <button
                    rt-list-row
                    type="button"
                    icon="eye"
                    data-testid="person.seeAs"
                    [heading]="'person.seeAs' | transloco"
                    (click)="seeAs()"
                  ></button>
                </li>
              }
              <!-- The place of "¿Algo no cuadra?": the last row of this card, for everybody. -->
            </ul>
          </rt-card>
        }
      </ng-template>
    </rt-split>
    @if (sheet().living) {
      <app-invitation-sheet [personId]="sheet().id" [(open)]="inviting" />
    }
    @if (hasDescendantSheet()) {
      <app-descendant-invitation-sheet [person]="sheet()" [(open)]="invitingDescendant" />
    }
    @if (portrait(); as portrait) {
      <rt-dialog
        data-testid="person.portraitSheet"
        [heading]="name"
        [closeLabel]="'more.dismiss' | transloco"
        [closeKeyLabel]="'more.dismissKey' | transloco"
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
      </rt-dialog>
    }
  `,
})
export class PersonView {
  protected readonly store = inject(TreeStore)
  private readonly portraits = inject(PortraitStore)
  private readonly router = inject(Router)
  private readonly texts = inject(PhraseTexts)
  private readonly language = this.texts.language
  protected readonly faces = personFaces()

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

  protected readonly legendary = computed(() => this.sheet().reliability === 'legendary')
  private readonly grandparent = computed(() => this.sheet().pathGrandparents.at(0)?.branch ?? null)
  protected readonly branch = computed(() => this.faces.branchRef(this.grandparent()))
  /** On the tint of a branch only when every way to them goes through it. */
  protected readonly face = computed(() =>
    this.faces.faceOf(this.sheet(), this.faces.branchOf(this.sheet().kinship)?.slot)
  )
  /** The shortest one, in names. To a parent there is nothing in between. */
  protected readonly way = computed(() => {
    const steps = this.sheet().examplePaths.at(0) ?? []
    if (steps.length <= 2) return undefined
    const names = steps.slice(1).map((person) => this.faces.shortNameOf(person))
    return {
      label: this.texts.key('person.way'),
      steps: shortenedWay([this.texts.key('person.you'), ...names]),
    }
  })
  protected readonly relation = computed(() =>
    kinshipSentence(
      this.sheet().kinship,
      { branch: this.grandparent(), legendary: this.legendary() },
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
  protected readonly isDocumented = computed(() => (this.sheet().sourceCount ?? 0) > 0)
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
    // Of the living that the tree shows, a date nobody wrote is said as it is of anybody.
    const isUndated = living && !this.store.withholdsLiving() && dated.birth === null
    const place = (key: string, written: WrittenPlace | null = null) => {
      const phrase = writtenPlacePhrase(written, this.language())
      if (phrase === null) return []
      return [{ key, params: { place: this.texts.say(phrase) } }]
    }
    return [
      ...(isUndated
        ? [lifespanPhrase({ ...dated, year: null }, this.language())]
        : personYears(dated, this.language())),
      ...place('person.bornIn', birth?.writtenPlace),
      ...place('person.diedIn', death?.writtenPlace),
    ].map(({ key, params }) => this.texts.key(key, params))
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

  protected readonly canSeeAs = computed(() => this.store.viewer() !== this.sheet().id)

  protected seeAs(): void {
    if (this.store.lookAs(this.sheet().id)) {
      void this.router.navigateByUrl(treePath(this.store.slug() ?? ''))
    }
  }
}
