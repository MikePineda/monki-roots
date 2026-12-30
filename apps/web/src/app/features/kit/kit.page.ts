import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { type Bar, RtBarChartComponent } from '../../shared/ui/bar-chart/bar-chart.component'
import type { AlbumFace, AlbumFamily } from '../../shared/ui/album/album-family'
import { RtAlbumComponent } from '../../shared/ui/album/album.component'
import type { BranchRef, BranchSlot } from '../../shared/ui/branch/branch'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { RtBottomNavComponent } from '../../shared/ui/bottom-nav/bottom-nav.component'
import { RtBranchBarComponent } from '../../shared/ui/branch-bar/branch-bar.component'
import { RtBranchPickerComponent } from '../../shared/ui/branch-picker/branch-picker.component'
import { RtActionRowComponent } from '../../shared/ui/action-row/action-row.component'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtChartFrameComponent } from '../../shared/ui/chart-frame/chart-frame.component'
import { RtChartTableDirective } from '../../shared/ui/chart-frame/chart-table.directive'
import { RtChartViewDirective } from '../../shared/ui/chart-frame/chart-view.directive'
import { RtDoorComponent } from '../../shared/ui/door/door.component'
import { RtDoorsComponent } from '../../shared/ui/door/doors.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import type { Face } from '../../shared/ui/face/face'
import { RtFaceComponent } from '../../shared/ui/face/face.component'
import { ICON_NAMES } from '../../shared/ui/icon/icon-names'
import { RtFactCardComponent } from '../../shared/ui/fact-card/fact-card.component'
import { RtFanComponent, type FanSector } from '../../shared/ui/fan/fan.component'
import { RtFanLegendComponent } from '../../shared/ui/fan/fan-legend.component'
import { RtGenerationListComponent } from '../../shared/ui/generation-list/generation-list.component'
import { tourLabels } from '../../layouts/tour/tour_labels'
import { RtTourComponent, type TourStepWords } from '../../shared/ui/tour/tour.component'
import { RtHowToReadComponent } from '../../shared/ui/how-to-read/how-to-read.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtLegendMarkerComponent } from '../../shared/ui/legend-marker/legend-marker.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtModeTabsComponent } from '../../shared/ui/mode-tabs/mode-tabs.component'
import { RtNumberedRowComponent } from '../../shared/ui/numbered-row/numbered-row.component'
import { RtMessageRowComponent } from '../../shared/ui/message/message-row.component'
import { RtMessageComponent } from '../../shared/ui/message/message.component'
import { RtTextAreaComponent } from '../../shared/ui/text-area/text-area.component'
import { RtNewsComponent } from '../../shared/ui/news/news.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtOptionGroupComponent } from '../../shared/ui/option/option-group.component'
import { RtOptionComponent } from '../../shared/ui/option/option.component'
import { RtPanelComponent } from '../../shared/ui/panel/panel.component'
import { RtPeopleOptionComponent } from '../../shared/ui/people-option/people-option.component'
import { RtPersonChipComponent } from '../../shared/ui/person-chip/person-chip.component'
import { RtPersonPanelComponent } from '../../shared/ui/person-panel/person-panel.component'
import { RtPlacePanelComponent } from '../../shared/ui/place-panel/place-panel.component'
import { RtPlacePeekComponent } from '../../shared/ui/place-peek/place-peek.component'
import { RtPersonPeekComponent } from '../../shared/ui/person-peek/person-peek.component'
import { RtPersonRowComponent } from '../../shared/ui/person-row/person-row.component'
import { RtRelationPillComponent } from '../../shared/ui/relation-pill/relation-pill.component'
import { RtRoundButtonComponent } from '../../shared/ui/round-button/round-button.component'
import { RtSectionLabelComponent } from '../../shared/ui/section-label/section-label.component'
import { RtStatRowComponent } from '../../shared/ui/stat-row/stat-row.component'
import { type RiverBranch, RtRiverComponent } from '../../shared/ui/river/river.component'
import { RtPortraitComponent } from '../../shared/ui/portrait/portrait.component'
import { RtRankedLineComponent } from '../../shared/ui/ranked-line/ranked-line.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import {
  RtShareBarsComponent,
  type ShareBar,
} from '../../shared/ui/share-bars/share-bars.component'
import { RtSheetComponent } from '../../shared/ui/sheet/sheet.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtStatGroupComponent } from '../../shared/ui/stat-tile/stat-group.component'
import { RtStatLinkComponent } from '../../shared/ui/stat-tile/stat-link.component'
import { RtStatTileComponent } from '../../shared/ui/stat-tile/stat-tile.component'
import type { ShareCardDrawing } from '../../shared/ui/share-card/share-card-drawing'
import { RtSwitchComponent } from '../../shared/ui/switch/switch.component'
import { RtTableComponent } from '../../shared/ui/table/table.component'
import { RtTableGroupComponent } from '../../shared/ui/table/table-group.component'
import { RtTablePersonComponent } from '../../shared/ui/table/table-person.component'
import { RtTableYearsComponent } from '../../shared/ui/table/table-years.component'
import { RtTextFieldComponent } from '../../shared/ui/text-field/text-field.component'
import { RtTextDirective, TEXT_STYLES } from '../../shared/ui/text/text.directive'
import { RtEventNoteComponent } from '../../shared/ui/thread/event-note.component'
import { RtThreadRowComponent } from '../../shared/ui/thread/thread-row.component'
import { RtThreadComponent } from '../../shared/ui/thread/thread.component'
import { RtLifeBarsComponent, type LifeBar } from '../../shared/ui/life-bars/life-bars.component'
import { RtPeriodBarsComponent } from '../../shared/ui/period-bars/period-bars.component'
import type { MapWorld } from '../../shared/ui/world-map/map-marks'
import type { TreeDrawing, TreeMark } from '../../shared/ui/family-tree/family-tree-marks'
import { RtFamilyTreeComponent } from '../../shared/ui/family-tree/family-tree.component'
import { RtStageFrameComponent } from '../../shared/ui/stage-frame/stage-frame.component'
import { RtStepperComponent } from '../../shared/ui/stepper/stepper.component'
import { RtStarChartComponent } from '../../shared/ui/star-chart/star-chart.component'
import { RtStarLegendComponent } from '../../shared/ui/star-chart/star-legend.component'
import type { StarName, StarSky } from '../../shared/ui/star-chart/star-marks'
import { RtWorldMapCaptionComponent } from '../../shared/ui/world-map/world-map-caption.component'
import {
  RtWorldMapLegendComponent,
  type MapLegendEntry,
} from '../../shared/ui/world-map/world-map-legend.component'
import {
  RtWorldMapComponent,
  type MapLine,
  type MapShade,
} from '../../shared/ui/world-map/world-map.component'
import { RtGenerationRiverComponent } from '../../shared/ui/journey/generation-river.component'
import { RtJourneyLegendComponent } from '../../shared/ui/journey/journey-legend.component'
import {
  RtJourneyMapComponent,
  type JourneyDot,
  type JourneyLine,
} from '../../shared/ui/journey/journey-map.component'
import { RtRankedBarComponent } from '../../shared/ui/ranked-bar/ranked-bar.component'
import { RtYearSliderComponent } from '../../shared/ui/year-slider/year-slider.component'
import { RtShareCardComponent } from '../../shared/ui/share-card/share-card.component'
import { RtDialogComponent } from '../../shared/ui/dialog/dialog.component'
import { RtDisclosureComponent } from '../../shared/ui/disclosure/disclosure.component'
import { RtPopoverComponent } from '../../shared/ui/popover/popover.component'
import { RtPopoverTriggerDirective } from '../../shared/ui/popover/popover-trigger.directive'
import { RtPersonHeaderComponent } from '../../shared/ui/person-header/person-header.component'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtRunningHeadComponent } from '../../shared/ui/running-head/running-head.component'
import { RtStickyComponent } from '../../shared/ui/sticky/sticky.component'
import { RtMoreOptionsComponent } from '../../shared/ui/more-options/more-options.component'
import { RtPageHeadComponent } from '../../shared/ui/page-head/page-head.component'
import type { Destination } from '../../shared/ui/destination/destination'
import { RtSearchBoxComponent } from '../../shared/ui/search-box/search-box.component'
import { RtSearchHeadComponent } from '../../shared/ui/search-head/search-head.component'
import type { FoundPerson, FoundSurname } from '../../shared/ui/search-results/search-answer'
import { RtSearchResultsComponent } from '../../shared/ui/search-results/search-results.component'
import { RtFamilyFigureComponent } from '../../shared/ui/family-figure/family-figure.component'
import type { FigureGroup, FigurePerson } from '../../shared/ui/family-figure/figure-group'
import { RtRailActionComponent } from '../../shared/ui/rail/rail-action.component'
import { RtRailComponent } from '../../shared/ui/rail/rail.component'
import { RtTopLineComponent } from '../../shared/ui/top-line/top-line.component'
import { RtWhoComponent } from '../../shared/ui/who/who.component'
import { RtViewerRowComponent } from '../../shared/ui/viewer-row/viewer-row.component'
import { RtThreadGapComponent } from '../../shared/ui/thread/thread-gap.component'
import { RtThemeFrameComponent } from '../../shared/ui/theme-frame/theme-frame.component'
import { RtWelcomeComponent } from '../../shared/ui/welcome/welcome.component'

/** Every ui-kit component in both themes (`/__kit`, development only). */
@Component({
  selector: 'app-kit',
  imports: [
    RouterLink,
    RtActionRowComponent,
    RtBarChartComponent,
    RtBottomNavComponent,
    RtBranchBarComponent,
    RtBranchPickerComponent,
    RtMoreOptionsComponent,
    RtPageHeadComponent,
    RtRailActionComponent,
    RtRailComponent,
    RtTopLineComponent,
    RtWhoComponent,
    RtButtonComponent,
    RtCardComponent,
    RtChartFrameComponent,
    RtChartTableDirective,
    RtChartViewDirective,
    RtAlbumComponent,
    RtDoorComponent,
    RtDoorsComponent,
    RtEmptyStateComponent,
    RtEventNoteComponent,
    RtFaceComponent,
    RtFactCardComponent,
    RtFanComponent,
    RtFanLegendComponent,
    RtGenerationListComponent,
    RtHowToReadComponent,
    RtTourComponent,
    RtIconComponent,
    RtLegendMarkerComponent,
    RtListComponent,
    RtListRowComponent,
    RtLoadingStateComponent,
    RtModeTabsComponent,
    RtMessageComponent,
    RtMessageRowComponent,
    RtNewsComponent,
    RtNoteComponent,
    RtTextAreaComponent,
    RtOptionComponent,
    RtOptionGroupComponent,
    RtNumberedRowComponent,
    RtPanelComponent,
    RtPeopleOptionComponent,
    RtPersonChipComponent,
    RtPersonPanelComponent,
    RtPersonPeekComponent,
    RtPlacePanelComponent,
    RtPlacePeekComponent,
    RtPersonRowComponent,
    RtPortraitComponent,
    RtRankedLineComponent,
    RtRelationPillComponent,
    RtRiverComponent,
    RtRoundButtonComponent,
    RtFamilyFigureComponent,
    RtRunningHeadComponent,
    RtSearchBoxComponent,
    RtSearchHeadComponent,
    RtSearchResultsComponent,
    RtSectionLabelComponent,
    RtSegmentedControlComponent,
    RtShareBarsComponent,
    RtSheetComponent,
    RtStackComponent,
    RtStatGroupComponent,
    RtStatLinkComponent,
    RtStatRowComponent,
    RtStatTileComponent,
    RtSwitchComponent,
    RtTableComponent,
    RtTableGroupComponent,
    RtTablePersonComponent,
    RtTableYearsComponent,
    RtTextDirective,
    RtTextFieldComponent,
    RtThemeFrameComponent,
    RtThreadComponent,
    RtThreadRowComponent,
    RtShareCardComponent,
    RtDialogComponent,
    RtDisclosureComponent,
    RtPopoverComponent,
    RtPopoverTriggerDirective,
    RtLifeBarsComponent,
    RtPeriodBarsComponent,
    RtFamilyTreeComponent,
    RtStageFrameComponent,
    RtStepperComponent,
    RtStarChartComponent,
    RtStarLegendComponent,
    RtWorldMapComponent,
    RtWorldMapCaptionComponent,
    RtWorldMapLegendComponent,
    RtGenerationRiverComponent,
    RtJourneyLegendComponent,
    RtJourneyMapComponent,
    RtRankedBarComponent,
    RtYearSliderComponent,
    RtPersonHeaderComponent,
    RtSectionComponent,
    RtStickyComponent,
    RtViewerRowComponent,
    RtThreadGapComponent,
    RtWelcomeComponent,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack>
      <h2 rtText="title">{{ 'kit.title' | transloco }}</h2>
      @for (theme of themes; track theme) {
        <rt-theme-frame [theme]="theme" [attr.data-testid]="'kit.' + theme">
          <rt-stack gap="lg">
            <h3 rtText="title">{{ 'theme.' + theme | transloco }}</h3>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.type' | transloco }}</h4>
              @for (style of styles; track style) {
                <p [rtText]="style">{{ person }} 1712</p>
              }
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.faces' | transloco }}</h4>
              <rt-stack direction="row" [attr.data-testid]="'kit.' + theme + '.faceSizes'">
                @for (size of faceSizes; track size) {
                  <rt-face
                    [size]="size"
                    [face]="{ portrait: portrait }"
                    [alt]="'person.portrait' | transloco: { name: person }"
                  />
                }
              </rt-stack>
              <rt-stack direction="row" [attr.data-testid]="'kit.' + theme + '.faces'">
                @for (one of faces; track one.id) {
                  <rt-face size="medium" [face]="one.face" />
                }
                <rt-face size="medium" [face]="{ initials: ('kit.you' | transloco), you: true }" />
              </rt-stack>
              <rt-stack direction="row" gap="sm">
                <rt-face [face]="{ missing: true }" />
                <rt-face [face]="{ missing: true }" />
                <p rtText="label">{{ 'kit.face.missing' | transloco }}</p>
              </rt-stack>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.cards' | transloco }}</h4>
              <rt-card
                [attr.data-testid]="'kit.' + theme + '.card'"
                [level]="5"
                [label]="'kit.card.label' | transloco"
              >
                <p rtText="body">{{ 'kit.fact' | transloco }}</p>
              </rt-card>
              <rt-stack gap="none">
                <h5 rt-section-label>{{ 'kit.card.known' | transloco }}</h5>
                <rt-card padding="snug">
                  <rt-note tone="plain" [text]="'kit.notePlain' | transloco" />
                </rt-card>
              </rt-stack>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.buttons' | transloco }}</h4>
              <rt-stack direction="row" gap="sm">
                <button rt-button type="button" variant="primary">
                  {{ 'kit.primary' | transloco }}
                </button>
                <button rt-button type="button">{{ 'kit.quiet' | transloco }}</button>
                <button rt-button type="button" variant="text">
                  <rt-icon name="refresh-cw" />
                  {{ 'kit.text' | transloco }}
                </button>
                <button rt-button type="button" variant="icon">
                  <rt-icon name="arrow-left" [label]="'kit.back' | transloco" />
                </button>
                <button rt-button type="button" [pressed]="true">
                  {{ 'kit.pressed' | transloco }}
                </button>
                <button rt-button type="button" disabled>{{ 'kit.disabled' | transloco }}</button>
                <button
                  rt-button
                  type="button"
                  variant="primary"
                  [loading]="true"
                  [loadingLabel]="'kit.busy' | transloco"
                >
                  {{ 'kit.primary' | transloco }}
                </button>
              </rt-stack>
              <rt-stack direction="row" gap="sm" [attr.data-testid]="'kit.' + theme + '.round'">
                <button
                  rt-round-button
                  type="button"
                  icon="minus"
                  [label]="'fan.zoomOut' | transloco"
                ></button>
                <button
                  rt-round-button
                  type="button"
                  icon="plus"
                  [label]="'fan.zoomIn' | transloco"
                ></button>
                <button
                  rt-round-button
                  type="button"
                  icon="square-square"
                  [label]="'map.fit' | transloco"
                  disabled
                ></button>
                <button
                  rt-round-button
                  type="button"
                  size="large"
                  icon="maximize"
                  [label]="'stage.enter' | transloco"
                ></button>
              </rt-stack>
            </rt-stack>

            <rt-stack>
              <h4 rtText="caption">{{ 'kit.fields' | transloco }}</h4>
              <rt-text-field
                kind="passphrase"
                [attr.data-testid]="'kit.' + theme + '.passphrase'"
                [label]="'kit.field.passphrase' | transloco"
                [hint]="'kit.field.hint' | transloco"
                [revealLabel]="'kit.field.reveal' | transloco"
                [hideLabel]="'kit.field.hide' | transloco"
                [revealText]="'kit.field.revealShort' | transloco"
                [hideText]="'kit.field.hideShort' | transloco"
                [(value)]="passphrase"
              />
              <rt-text-field
                kind="passphrase"
                [label]="'kit.field.passphrase' | transloco"
                [errorLead]="'kit.errorLead' | transloco"
                [error]="'kit.field.error' | transloco"
                [revealLabel]="'kit.field.reveal' | transloco"
                [hideLabel]="'kit.field.hide' | transloco"
                [(value)]="passphrase"
              />
              <rt-text-field
                kind="passphrase"
                errorIcon="clock"
                errorKind="other"
                [disabled]="true"
                [label]="'kit.field.passphrase' | transloco"
                [error]="'kit.disabledError' | transloco"
                [revealLabel]="'kit.field.reveal' | transloco"
                [hideLabel]="'kit.field.hide' | transloco"
                [(value)]="passphrase"
              />
              <rt-text-field
                [label]="'kit.field.search' | transloco"
                [value]="'kit.field.sample' | transloco"
              />
              <rt-sticky>
                <rt-text-field
                  kind="search"
                  [label]="'kit.field.search' | transloco"
                  [clearLabel]="'search.clear' | transloco"
                  [value]="'kit.field.sample' | transloco"
                />
              </rt-sticky>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.rows' | transloco }}</h4>
              <rt-card
                padding="rows"
                [attr.data-testid]="'kit.' + theme + '.people'"
                [level]="5"
                [label]="'kit.peopleRows' | transloco"
              >
                <ul rt-list>
                  <li>
                    <a
                      rt-person-row
                      routerLink="/__kit"
                      [name]="person"
                      [detail]="'kit.row.grandmother' | transloco"
                      [face]="{ portrait: portrait }"
                      [branch]="branches[1]"
                      [found]="[[7, 12]]"
                    ></a>
                  </li>
                  <li>
                    <a
                      rt-person-row
                      routerLink="/__kit"
                      [name]="longName"
                      [detail]="'kit.row.benigno' | transloco"
                      [face]="{ initials: 'BV', branch: 3 }"
                      [branch]="branches[2]"
                    ></a>
                  </li>
                  <li>
                    <a
                      rt-person-row
                      routerLink="/__kit"
                      detail="c. 1452"
                      [name]="lines[0].name"
                      [face]="{ initials: 'OM', branch: 1 }"
                      [legendary]="true"
                    ></a>
                  </li>
                  <li>
                    <div
                      rt-person-row
                      name="Ofelia Montefrío"
                      detail="1980"
                      [face]="{ initials: 'OM', branch: 4 }"
                    ></div>
                  </li>
                </ul>
              </rt-card>
              <rt-card padding="snug" [attr.data-testid]="'kit.' + theme + '.who'">
                <ul rt-list>
                  <li>
                    <button
                      rt-person-row
                      type="button"
                      name="Ginés Montefrío"
                      [face]="{ initials: 'GM' }"
                      [action]="'who.choose' | transloco"
                      [selected]="false"
                    ></button>
                  </li>
                  <li>
                    <button
                      rt-person-row
                      type="button"
                      [name]="person"
                      [detail]="'kit.row.aldara' | transloco"
                      [face]="{ initials: 'AM', branch: 2, you: true }"
                      [action]="'who.choose' | transloco"
                      [selected]="true"
                    ></button>
                  </li>
                </ul>
              </rt-card>
              <rt-card padding="rows">
                <ul rt-list>
                  <li>
                    <button
                      rt-list-row
                      type="button"
                      icon="git-commit-vertical"
                      [heading]="'kit.row.thread' | transloco"
                      [detail]="'kit.row.threadDetail' | transloco"
                    ></button>
                  </li>
                  <li>
                    <button
                      rt-list-row
                      type="button"
                      icon="book-open"
                      trailing="312"
                      [heading]="'kit.row.surnames' | transloco"
                    ></button>
                  </li>
                  <li>
                    <button
                      rt-list-row
                      type="button"
                      kind="person"
                      trailing="68"
                      [heading]="person"
                      [branch]="branches[0]"
                      [detail]="'kit.row.aldara' | transloco"
                    ></button>
                  </li>
                  <li>
                    <button
                      rt-list-row
                      type="button"
                      kind="person"
                      trailing="22"
                      [heading]="longName"
                      [branch]="branches[2]"
                      [detail]="'kit.row.benigno' | transloco"
                    ></button>
                  </li>
                  <li>
                    <button
                      rt-list-row
                      type="button"
                      kind="person"
                      [heading]="person"
                      [detail]="'kit.row.aldara' | transloco"
                      [note]="'who.chosen' | transloco"
                      [selected]="true"
                    ></button>
                  </li>
                  <li>
                    <button
                      rt-list-row
                      type="button"
                      kind="person"
                      [heading]="lines[0].name"
                      detail="c. 1452"
                      [legendary]="true"
                      [action]="'who.choose' | transloco"
                    ></button>
                  </li>
                  <li>
                    <div
                      rt-list-row
                      icon="globe"
                      trailing="9"
                      [heading]="'kit.row.countries' | transloco"
                    ></div>
                  </li>
                  <li>
                    <a
                      rt-list-row
                      routerLink="/__kit"
                      kind="setting"
                      icon="route"
                      [heading]="'kit.row.tour' | transloco"
                    ></a>
                  </li>
                  <li>
                    <a
                      rt-list-row
                      routerLink="/__kit"
                      kind="setting"
                      icon="book-open"
                      [heading]="'kit.row.help' | transloco"
                    ></a>
                  </li>
                </ul>
              </rt-card>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.options' | transloco }}</h4>
              <h5 rtText="title">{{ 'kit.option.question' | transloco }}</h5>
              <rt-option-group [attr.data-testid]="'kit.' + theme + '.options'">
                <button
                  rt-option
                  type="button"
                  [heading]="'kit.option.me' | transloco"
                  [detail]="'kit.option.meDetail' | transloco"
                  [face]="{ initials: 'ZT', branch: 1 }"
                  [selected]="answer() === 'me'"
                  (click)="answer.set('me')"
                ></button>
                <button
                  rt-option
                  type="button"
                  [heading]="'kit.option.father' | transloco"
                  [selected]="answer() === 'father'"
                  (click)="answer.set('father')"
                ></button>
                <button
                  rt-option
                  type="button"
                  [heading]="'kit.option.notHere' | transloco"
                  [detail]="'kit.option.notHereDetail' | transloco"
                  [face]="{ missing: true }"
                  [selected]="answer() === 'notHere'"
                  (click)="answer.set('notHere')"
                ></button>
                <a
                  rt-option
                  routerLink="/__kit"
                  icon="eye"
                  [heading]="'kit.option.look' | transloco"
                  [detail]="'kit.option.lookDetail' | transloco"
                ></a>
              </rt-option-group>
              <rt-option-group [attr.data-testid]="'kit.' + theme + '.peopleOptions'">
                <button
                  rt-people-option
                  type="button"
                  size="side"
                  [heading]="'kit.peopleOption.side' | transloco"
                  [names]="'kit.peopleOption.couple' | transloco"
                  [detail]="'kit.peopleOption.parentsOf' | transloco"
                  [faces]="[
                    { initials: 'YT', branch: 1 },
                    { initials: 'KM', branch: 2 },
                  ]"
                ></button>
                <button
                  rt-people-option
                  type="button"
                  [heading]="'kit.peopleOption.name' | transloco"
                  [detail]="'kit.peopleOption.detail' | transloco"
                  [found]="[[7, 16]]"
                  [faces]="[{ initials: 'ZT' }]"
                ></button>
              </rt-option-group>
              <rt-option-group [columns]="2" [label]="'kit.option.through' | transloco">
                <button
                  rt-option
                  type="button"
                  size="short"
                  [heading]="'kit.option.byFather' | transloco"
                  [selected]="side() === 'father'"
                  (click)="side.set('father')"
                ></button>
                <button
                  rt-option
                  type="button"
                  size="short"
                  [heading]="'kit.option.byMother' | transloco"
                  [selected]="side() === 'mother'"
                  (click)="side.set('mother')"
                ></button>
              </rt-option-group>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.welcome.label' | transloco }}</h4>
              <rt-welcome [attr.data-testid]="'kit.' + theme + '.welcome'">
                <h5 rtWelcomeTitle rtText="display">{{ 'kit.welcome.title' | transloco }}</h5>
                <rt-note rtWelcomeNotice icon="feather" [text]="'kit.welcome.notice' | transloco" />
                <button rtWelcomeWay rt-button type="button" variant="primary">
                  {{ 'kit.welcome.enter' | transloco }}
                </button>
                <rt-note
                  rtWelcomeMore
                  tone="plain"
                  icon="link"
                  [text]="'kit.welcome.more' | transloco"
                />
              </rt-welcome>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.relations' | transloco }}</h4>
              <rt-relation-pill
                [attr.data-testid]="'kit.' + theme + '.relation'"
                [text]="'kit.relation.grandmother' | transloco"
                [branch]="branches[1]"
              />
              <rt-relation-pill [text]="'kit.relation.uncle' | transloco" />
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.modes' | transloco }}</h4>
              <rt-mode-tabs
                [testId]="'kit.' + theme + '.modes'"
                [label]="'kit.mode.people' | transloco"
                [tabs]="[
                  { value: 'fan', label: ('kit.mode.fan' | transloco) },
                  { value: 'tree', label: ('kit.mode.tree' | transloco) },
                  { value: 'sky', label: ('kit.mode.sky' | transloco) },
                  { value: 'list', label: ('kit.mode.list' | transloco) },
                ]"
                [(value)]="mode"
              />
              <rt-mode-tabs
                [columns]="3"
                [label]="'kit.mode.time' | transloco"
                [tabs]="[
                  { value: 'line', label: ('kit.mode.line' | transloco) },
                  { value: 'ends', label: ('kit.mode.ends' | transloco) },
                  { value: 'alive', label: ('kit.mode.alive' | transloco) },
                ]"
                [(value)]="timeMode"
              />
              <rt-mode-tabs
                [columns]="2"
                [label]="'kit.mode.people' | transloco"
                [tabs]="[
                  { value: 'fan', label: ('kit.mode.fan' | transloco) },
                  { value: 'tree', label: ('kit.mode.tree' | transloco) },
                  { value: 'sky', label: ('kit.mode.sky' | transloco) },
                  { value: 'list', label: ('kit.mode.list' | transloco) },
                ]"
                [(value)]="mode"
              />
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.album' | transloco }}</h4>
              <rt-card>
                <rt-album
                  [attr.data-testid]="'kit.' + theme + '.album'"
                  [family]="album()"
                  [label]="'album.label.your' | transloco"
                  [hint]="'album.hint.your' | transloco"
                />
              </rt-card>
              <rt-card>
                <rt-album
                  [attr.data-testid]="'kit.' + theme + '.albumOfOneSide'"
                  [family]="albumOfOneSide()"
                  [label]="'album.label.your' | transloco"
                />
              </rt-card>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.doors' | transloco }}</h4>
              <ul rt-doors>
                @for (door of doors; track door.id) {
                  <li>
                    <a
                      rt-door
                      routerLink="/__kit"
                      [icon]="door.icon"
                      [name]="'nav.' + door.id | transloco"
                      [question]="'nav.question.' + door.id | transloco"
                      [value]="
                        door.count && ('cover.ancestors.other' | transloco: { count: door.count })
                      "
                    ></a>
                  </li>
                }
              </ul>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.statRows' | transloco }}</h4>
              <rt-card padding="rows">
                <ul rt-list>
                  <li>
                    <a
                      rt-stat-row
                      routerLink="/__kit"
                      [label]="'kit.statRow.oldest' | transloco"
                      [value]="'kit.stat.oldestValue' | transloco"
                    ></a>
                  </li>
                  <li>
                    <a
                      rt-stat-row
                      routerLink="/__kit"
                      [label]="'kit.statRow.longest' | transloco"
                      [value]="'kit.statRow.longestValue' | transloco"
                    ></a>
                  </li>
                  <li>
                    <div
                      rt-stat-row
                      [label]="'kit.statRow.name' | transloco"
                      [value]="'kit.statRow.nameValue' | transloco"
                    ></div>
                  </li>
                </ul>
              </rt-card>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.stats' | transloco }}</h4>
              <dl rt-stat-group>
                <div
                  rt-stat-tile
                  size="hero"
                  value="1,284"
                  [label]="'kit.stat.ancestors' | transloco"
                ></div>
                <div rt-stat-tile value="68" [label]="'kit.stat.generations' | transloco"></div>
                <div
                  rt-stat-tile
                  [attr.data-testid]="'kit.' + theme + '.bce'"
                  [value]="'kit.stat.oldestValue' | transloco"
                  [label]="'kit.stat.oldest' | transloco"
                ></div>
                <div rt-stat-tile value="9" [label]="'kit.stat.countries' | transloco">
                  <a rt-stat-link routerLink="/__kit">{{ 'cover.seeMap' | transloco }}</a>
                </div>
                <div rt-stat-tile value="312" [label]="'kit.stat.surnames' | transloco"></div>
              </dl>
              <dl rt-stat-group [even]="true">
                @for (branch of branches; track branch.slot) {
                  <div
                    rt-stat-tile
                    value="12"
                    [label]="branch.name"
                    [branch]="branch.slot"
                    [detail]="'kit.generationsShort' | transloco: { count: 4 }"
                  ></div>
                }
              </dl>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.people' | transloco }}</h4>
              <rt-stack direction="row" gap="sm">
                <button
                  rt-person-chip
                  type="button"
                  years="1712–1780"
                  [name]="person"
                  [branch]="branches[0]"
                ></button>
                <button
                  rt-person-chip
                  type="button"
                  name="Fermín Valdeluna"
                  [branch]="branches[2]"
                  [pressed]="chosen()"
                  (click)="chosen.set(!chosen())"
                ></button>
                <button
                  rt-person-chip
                  type="button"
                  name="Orsavio de Monteniebla"
                  [legendaryLabel]="'kit.legendary' | transloco"
                ></button>
              </rt-stack>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.segments' | transloco }}</h4>
              <rt-segmented-control
                [testId]="'kit.' + theme + '.look'"
                [label]="'theme.label' | transloco"
                [options]="[
                  { value: 'light', label: ('theme.light' | transloco) },
                  { value: 'dark', label: ('theme.dark' | transloco) },
                  { value: 'system', label: ('theme.system' | transloco) },
                ]"
                [(value)]="look"
              />
              <rt-segmented-control
                [label]="'kit.segment.surnames' | transloco"
                [options]="surnameCounts"
                [(value)]="surnameCount"
              />
              <rt-segmented-control
                [label]="'kit.grandparents' | transloco"
                [options]="[
                  {
                    value: 'Aurelio',
                    label: 'Aurelio',
                    branch: 1,
                    detail: ('kit.generationsShort' | transloco: { count: 68 }),
                  },
                  {
                    value: 'Ofelia',
                    label: 'Ofelia',
                    branch: 2,
                    detail: ('kit.generationsShort' | transloco: { count: 31 }),
                  },
                  {
                    value: 'Fermín',
                    label: 'Fermín',
                    branch: 3,
                    detail: ('kit.generationsShort' | transloco: { count: 22 }),
                  },
                  {
                    value: 'Clotilde',
                    label: 'Clotilde',
                    branch: 4,
                    disabled: true,
                    detail: ('thread.unknown' | transloco),
                  },
                ]"
                [(value)]="grandparent"
              />
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.navigation' | transloco }}</h4>
              <rt-bottom-nav [label]="'nav.label' | transloco" [items]="destinations()" />
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.rail' | transloco }}</h4>
              <rt-rail
                [label]="'nav.label' | transloco"
                [treeLabel]="'nav.tree' | transloco"
                treeName="Familia Montefrío"
                [items]="destinations()"
                [note]="'nav.private' | transloco"
              >
                <button rt-rail-action type="button" icon="compass">
                  {{ 'kit.showTour' | transloco }}
                </button>
              </rt-rail>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.topLine' | transloco }}</h4>
              <rt-top-line
                youLink="/__kit"
                searchLink="/__kit"
                [who]="{
                  face: { initials: 'FV', branch: 3 },
                  short: ('topLine.as' | transloco: { name: 'Fermín' }),
                  label: ('topLine.seeingAs' | transloco),
                  name: 'Fermín Valdeluna',
                  action: ('topLine.back' | transloco),
                  strip: {
                    text: ('topLine.strip' | transloco: { name: 'Fermín' }),
                    action: ('topLine.back' | transloco),
                  },
                }"
                [youLabel]="'topLine.settings' | transloco"
                [searchShort]="'nav.searchShort' | transloco"
              />
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.pageHead' | transloco }}</h4>
              <!-- The kit has its own first heading: this one says a lower level. -->
              <rt-page-head
                [level]="5"
                [heading]="'nav.people' | transloco"
                [lead]="'nav.question.people' | transloco"
              >
                <rt-more-options rtPageHeadOptions [label]="'nav.moreOptions' | transloco">
                  <rt-card padding="rows">
                    <ul rt-list>
                      <li>
                        <button
                          rt-list-row
                          type="button"
                          kind="setting"
                          icon="share-2"
                          [heading]="'share.action' | transloco"
                        ></button>
                      </li>
                    </ul>
                  </rt-card>
                </rt-more-options>
                <rt-mode-tabs
                  rtPageHeadModes
                  [label]="'nav.modes' | transloco: { destination: ('nav.people' | transloco) }"
                  [tabs]="[
                    { value: 'fan', label: ('nav.mode.fan' | transloco) },
                    { value: 'familyTree', label: ('nav.mode.familyTree' | transloco) },
                    { value: 'sky', label: ('nav.mode.sky' | transloco) },
                    { value: 'list', label: ('nav.mode.list' | transloco) },
                  ]"
                  [columns]="2"
                  [(value)]="mode"
                />
              </rt-page-head>
              <rt-search-head
                [level]="5"
                [heading]="'search.title' | transloco"
                [cancelLabel]="'search.cancel' | transloco"
              >
                <rt-text-field
                  kind="search"
                  [label]="'search.label' | transloco"
                  [clearLabel]="'search.clear' | transloco"
                />
              </rt-search-head>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.branchPicker' | transloco }}</h4>
              <rt-branch-picker
                [testId]="'kit.' + theme + '.branch'"
                [label]="'thread.question' | transloco"
                [summary]="'kitLayout.navigation.branch' | transloco: { name: grandparent() }"
                [options]="[
                  {
                    value: 'Aurelio',
                    label: 'Aurelio',
                    branch: 1,
                    detail: ('kit.generationsShort' | transloco: { count: 76 }),
                  },
                  {
                    value: 'Obdulia',
                    label: 'Obdulia',
                    branch: 2,
                    detail: ('kit.generationsShort' | transloco: { count: 31 }),
                  },
                  {
                    value: 'Fermín',
                    label: 'Fermín',
                    branch: 3,
                    detail: ('kit.generationsShort' | transloco: { count: 22 }),
                  },
                  {
                    value: 'Clotilde',
                    label: 'Clotilde',
                    branch: 4,
                    disabled: true,
                    detail: ('thread.unknown' | transloco),
                  },
                ]"
                [(value)]="grandparent"
              />
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.who' | transloco }}</h4>
              <rt-card [label]="'you.who.heading' | transloco" [level]="5">
                <rt-who
                  [face]="{ initials: 'AM', branch: 1, you: true }"
                  [label]="'topLine.youAre' | transloco"
                  [name]="person"
                  [detail]="'you.who.fromYou' | transloco"
                  [action]="'you.who.change' | transloco"
                />
              </rt-card>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.sheet' | transloco }}</h4>
              <rt-stack direction="row" gap="sm">
                <button
                  rt-button
                  type="button"
                  [attr.data-testid]="'kit.' + theme + '.openSheet'"
                  (click)="sheet.set(theme)"
                >
                  {{ 'kit.showSheet' | transloco }}
                </button>
                <button
                  rt-button
                  type="button"
                  [attr.data-testid]="'kit.' + theme + '.openLongSheet'"
                  (click)="longSheet.set(theme)"
                >
                  {{ 'kit.showLongSheet' | transloco }}
                </button>
              </rt-stack>
              <rt-sheet
                [attr.data-testid]="'kit.' + theme + '.sheet'"
                [heading]="'kit.sheetTitle' | transloco"
                [lead]="'kit.sheetLead' | transloco"
                [closeLabel]="'kit.closeSheet' | transloco"
                [open]="sheet() === theme"
                (openChange)="sheet.set($event ? theme : null)"
              >
                <rt-stack>
                  <p rtText="body">{{ 'kit.sheetText' | transloco }}</p>
                  <rt-card padding="rows">
                    <ul rt-list>
                      <li>
                        <a
                          rt-list-row
                          routerLink="/__kit"
                          kind="setting"
                          icon="route"
                          [heading]="'kit.row.tour' | transloco"
                        ></a>
                      </li>
                      <li>
                        <a
                          rt-list-row
                          routerLink="/__kit"
                          kind="setting"
                          icon="book-open"
                          [heading]="'kit.row.help' | transloco"
                        ></a>
                      </li>
                    </ul>
                  </rt-card>
                  <button rt-button type="button">{{ 'kit.quiet' | transloco }}</button>
                </rt-stack>
              </rt-sheet>
              <rt-sheet
                [attr.data-testid]="'kit.' + theme + '.longSheet'"
                [heading]="'kit.longSheetTitle' | transloco"
                [closeLabel]="'kit.closeSheet' | transloco"
                [open]="longSheet() === theme"
                (openChange)="longSheet.set($event ? theme : null)"
              >
                <rt-stack>
                  <p rtText="body">{{ 'kit.longSheetText' | transloco }}</p>
                  <rt-card padding="rows">
                    <ul rt-list>
                      @for (line of lives; track line.id) {
                        <li>
                          <div
                            rt-person-row
                            [name]="line.name"
                            [detail]="line.detail"
                            [face]="{ initials: line.name.slice(0, 1) }"
                          ></div>
                        </li>
                      }
                      @for (branch of branches; track branch.slot) {
                        <li>
                          <div
                            rt-person-row
                            [name]="branch.name"
                            [detail]="'kit.generationsShort' | transloco: { count: branch.slot }"
                            [face]="{ initials: branch.name.slice(0, 1), branch: branch.slot }"
                          ></div>
                        </li>
                      }
                    </ul>
                  </rt-card>
                  <button
                    rt-button
                    type="button"
                    [attr.data-testid]="'kit.' + theme + '.longSheetEnd'"
                    (click)="longSheet.set(null)"
                  >
                    {{ 'kit.longSheetEnd' | transloco }}
                  </button>
                </rt-stack>
              </rt-sheet>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.dialog' | transloco }}</h4>
              <rt-stack direction="row" gap="sm">
                <button
                  rt-button
                  type="button"
                  [attr.data-testid]="'kit.' + theme + '.openDialog'"
                  (click)="dialog.set(theme)"
                >
                  {{ 'kit.showDialog' | transloco }}
                </button>
              </rt-stack>
              <rt-dialog
                [attr.data-testid]="'kit.' + theme + '.dialog'"
                [heading]="'kit.dialogTitle' | transloco"
                [lead]="'kit.dialogLead' | transloco"
                [closeLabel]="'kit.closeSheet' | transloco"
                [closeKeyLabel]="'more.dismissKey' | transloco"
                [open]="dialog() === theme"
                (openChange)="dialog.set($event ? theme : null)"
              >
                <rt-stack>
                  <p rtText="body">{{ 'kit.dialogText' | transloco }}</p>
                  <rt-stack gap="sm">
                    <button rt-button type="button" variant="primary">
                      {{ 'share.action' | transloco }}
                    </button>
                    <button rt-button type="button">{{ 'share.save' | transloco }}</button>
                  </rt-stack>
                </rt-stack>
              </rt-dialog>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.tour' | transloco }}</h4>
              <rt-stack direction="row" gap="sm">
                <button
                  rt-button
                  type="button"
                  [attr.data-testid]="'kit.' + theme + '.openTour'"
                  [attr.data-tour]="'kit-' + theme + '-button'"
                  (click)="tourStep.set(0); tour.set(theme)"
                >
                  {{ 'kit.showTour' | transloco }}
                </button>
              </rt-stack>
              <rt-card [attr.data-tour]="'kit-' + theme + '-card'">
                <p rtText="body">{{ 'kit.tourPiece' | transloco }}</p>
              </rt-card>
              <rt-tour
                [shown]="tour() === theme"
                [steps]="tourSteps(theme)"
                [labels]="tourLabels()"
                [(at)]="tourStep"
                (skip)="tour.set(null)"
                (done)="tour.set(null)"
              />
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.popover' | transloco }}</h4>
              <rt-popover
                [attr.data-testid]="'kit.' + theme + '.menu'"
                [label]="'kit.moreOptions' | transloco"
                [open]="menu() === theme"
                (openChange)="menu.set($event ? theme : null)"
              >
                <button rt-button rtPopoverTrigger type="button">
                  <rt-icon name="ellipsis" />
                  {{ 'kit.moreOptions' | transloco }}
                </button>
                <rt-stack gap="sm">
                  <p rtText="label">{{ 'kit.popoverText' | transloco }}</p>
                  <rt-card padding="rows">
                    <ul rt-list>
                      <li>
                        <button
                          rt-list-row
                          type="button"
                          kind="setting"
                          icon="maximize"
                          [heading]="'stage.enter' | transloco"
                        ></button>
                      </li>
                      <li>
                        <button
                          rt-list-row
                          type="button"
                          kind="setting"
                          icon="share-2"
                          [heading]="'share.action' | transloco"
                        ></button>
                      </li>
                    </ul>
                  </rt-card>
                </rt-stack>
              </rt-popover>
              <rt-search-box
                [attr.data-testid]="'kit.' + theme + '.results'"
                [label]="'kit.field.search' | transloco"
                [shortLabel]="'nav.searchShort' | transloco"
                [resultsLabel]="'search.results' | transloco"
                [keyLabel]="'nav.key' | transloco"
                [closeLabel]="'search.close' | transloco"
                [keysLabel]="'search.keys' | transloco"
              >
                <rt-search-results
                  [label]="'search.results' | transloco"
                  [surnamesLabel]="'search.surnamesFound' | transloco"
                  [status]="'kit.results' | transloco"
                  [people]="foundPeople()"
                  [surnames]="foundSurnames()"
                  [allLabel]="'search.all' | transloco: { count: 12 }"
                  [allLink]="{ link: '/__kit' }"
                />
              </rt-search-box>
              <!-- The same ones as a page has them: on a desktop the surnames are beside the people. -->
              <rt-search-results
                [label]="'search.results' | transloco"
                [surnamesLabel]="'search.surnamesFound' | transloco"
                [status]="'kit.results' | transloco"
                [people]="foundPeople()"
                [surnames]="foundSurnames()"
                [beside]="true"
                [allLabel]="'search.all' | transloco: { count: 12 }"
              />
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.panel' | transloco }}</h4>
              <rt-panel [level]="5" [heading]="'cover.factTitle' | transloco">
                <button rt-button rtPanelAction type="button" variant="text">
                  <rt-icon name="refresh-cw" />
                  {{ 'cover.anotherFact' | transloco }}
                </button>
                <p rtText="lead">{{ 'kit.fact' | transloco }}</p>
              </rt-panel>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.facts' | transloco }}</h4>
              <rt-fact-card
                figure="1,284"
                [level]="5"
                [heading]="'kit.stat.ancestors' | transloco"
                [sentence]="'kit.fact' | transloco"
              >
                <a rt-list-row routerLink="/__kit" [heading]="'kit.row.thread' | transloco"></a>
              </rt-fact-card>
              <rt-fact-card
                tone="warm"
                [level]="5"
                [heading]="'cover.factTitle' | transloco"
                [sentence]="'kit.fact' | transloco"
              >
                <button rt-button rtFactAction type="button" variant="text">
                  <rt-icon name="refresh-cw" />
                  {{ 'cover.anotherFact' | transloco }}
                </button>
              </rt-fact-card>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.shareCard' | transloco }}</h4>
              <rt-share-card
                [attr.data-testid]="'kit.' + theme + '.shortCard'"
                [content]="{
                  headline: ('kit.stat.ancestors' | transloco),
                  figure: '1,284',
                  lines: ['kit.fact' | transloco],
                  origin: ('card.origin' | transloco),
                }"
                [alt]="'kit.fact' | transloco"
                [loadingLabel]="'share.drawing' | transloco"
                [failedLabel]="'share.drawFailed' | transloco"
              />
              <rt-share-card
                [attr.data-testid]="'kit.' + theme + '.longCard'"
                [content]="{
                  headline: ('facts.oldestParent.title' | transloco),
                  figure: ('kit.shareFigure' | transloco),
                  lines: [
                    'kit.shareLong' | transloco: { name: longName, child: person },
                    'kit.legendText' | transloco,
                  ],
                  origin: ('card.origin' | transloco),
                }"
                [alt]="'kit.shareLong' | transloco: { name: longName, child: person }"
                [loadingLabel]="'share.drawing' | transloco"
                [failedLabel]="'share.drawFailed' | transloco"
              />
              @for (drawn of drawings; track drawn.id) {
                <rt-share-card
                  [attr.data-testid]="'kit.' + theme + '.' + drawn.id"
                  [content]="{
                    headline: ('kit.stat.ancestors' | transloco),
                    figure: null,
                    drawing: drawn.drawing,
                    lines: ['kit.fact' | transloco],
                    origin: ('card.origin' | transloco),
                  }"
                  [format]="drawn.format"
                  [alt]="'kit.fact' | transloco"
                  [loadingLabel]="'share.drawing' | transloco"
                  [failedLabel]="'share.drawFailed' | transloco"
                />
              }
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.switch' | transloco }}</h4>
              <rt-card padding="rows">
                <rt-switch [label]="'share.addLink' | transloco" [checked]="false" />
                <rt-switch [label]="'share.sendText' | transloco" [checked]="true" />
              </rt-card>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.shares' | transloco }}</h4>
              <rt-share-bars [bars]="shares" />
            </rt-stack>

            <rt-stack gap="none">
              <h4 rtText="caption">{{ 'kit.rowsGoOn' | transloco }}</h4>
              <ul rt-list>
                <li><div rt-list-row kind="person" [heading]="person"></div></li>
              </ul>
              <ul rt-list [continues]="true">
                <li><div rt-list-row kind="person" [heading]="longName"></div></li>
              </ul>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.actionRow' | transloco }}</h4>
              <rt-card padding="rows">
                <ul rt-list>
                  @for (one of links; track one.name) {
                    <li>
                      <rt-action-row
                        icon="link"
                        [heading]="'kit.actionRowName' | transloco: { name: one.name }"
                        [detail]="'kit.actionRowDetail' | transloco"
                      >
                        <button rt-button type="button" variant="text">
                          {{ 'inviting.withdraw.action' | transloco }}
                        </button>
                      </rt-action-row>
                    </li>
                  }
                </ul>
              </rt-card>
              <rt-card padding="rows">
                <table rt-table words [attr.aria-label]="'kit.actionRow' | transloco">
                  <thead>
                    <tr>
                      <th scope="col">{{ 'inviting.list.link' | transloco }}</th>
                      <th scope="col">{{ 'inviting.list.until' | transloco }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (one of links; track one.name) {
                      <tr>
                        <th scope="row">
                          {{ 'kit.actionRowName' | transloco: { name: one.name } }}
                        </th>
                        <td>{{ 'kit.actionRowDetail' | transloco }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </rt-card>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.note' | transloco }}</h4>
              <rt-note
                [attr.data-testid]="'kit.' + theme + '.note'"
                [text]="'kit.noteSide' | transloco"
              />
              <rt-note icon="key-round" [text]="'kit.noteKey' | transloco" />
              <rt-note icon="hourglass" tone="plain" [text]="'kit.noteText' | transloco" />
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.news' | transloco }}</h4>
              <rt-news
                icon="refresh-cw"
                [attr.data-testid]="'kit.' + theme + '.news'"
                [text]="'newBuild.ready' | transloco"
              >
                <button rt-button type="button" variant="primary">
                  {{ 'newBuild.take' | transloco }}
                </button>
                <button rt-button type="button" variant="text">
                  {{ 'newBuild.notNow' | transloco }}
                </button>
              </rt-news>
            </rt-stack>

            <rt-stack gap="sm" [attr.data-testid]="'kit.' + theme + '.message'">
              <h4 rtText="caption">{{ 'kit.message' | transloco }}</h4>
              <rt-text-area
                [label]="'note.label' | transloco"
                [hint]="'note.reader' | transloco"
                [count]="'note.count' | transloco: { count: 71, max: 1000 }"
                [value]="'kit.messageText' | transloco"
              />
              <rt-text-area
                [label]="'note.label' | transloco"
                [error]="'note.tooLong.other' | transloco: { count: 12 }"
              />
              <rt-message
                [heading]="longName"
                link="/__kit"
                [level]="5"
                [face]="{ portrait: portrait }"
                [state]="{ text: 'inbox.state.new' | transloco, tone: 'new' }"
                [typed]="'kit.messageText' | transloco"
                [lines]="[
                  'inbox.from' | transloco,
                  { typed: person },
                  'inbox.when.today' | transloco: { time: '11:05' },
                ]"
              >
                <button rt-button type="button" variant="text">
                  {{ 'inbox.act.seen' | transloco }}
                </button>
                <button rt-button type="button" variant="text">
                  {{ 'inbox.act.erase' | transloco }}
                </button>
              </rt-message>
              <rt-card padding="flush">
                <ul rt-list>
                  @for (isChosen of [true, false]; track isChosen) {
                    <li>
                      <button
                        rt-message-row
                        type="button"
                        icon="feather"
                        [heading]="'inbox.tree' | transloco"
                        isTyped
                        [words]="'kit.messageText' | transloco"
                        [when]="'inbox.when.today' | transloco: { time: '11:05' }"
                        [state]="{
                          text: 'inbox.state.done' | transloco,
                          tone: 'past',
                          icon: 'check',
                        }"
                        [selected]="isChosen"
                      ></button>
                    </li>
                  }
                </ul>
              </rt-card>
              <button
                rt-list-row
                wash
                kind="setting"
                type="button"
                icon="circle-help"
                [heading]="'note.action' | transloco"
                [detail]="'note.detail' | transloco"
                [pill]="'inbox.new.other' | transloco: { count: 3 }"
              ></button>
            </rt-stack>

            <rt-stack>
              <h4 rtText="caption">{{ 'kit.river' | transloco }}</h4>
              <rt-river />
              <rt-river
                [branches]="river"
                [label]="'kit.riverLabel' | transloco"
                [mouthLabel]="'kit.you' | transloco"
              />
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.empty' | transloco }}</h4>
              <rt-empty-state
                [level]="5"
                [heading]="'kit.emptyTitle' | transloco"
                [text]="'kit.emptyText' | transloco"
              >
                <button rt-button type="button">{{ 'kit.emptyAction' | transloco }}</button>
              </rt-empty-state>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.loading' | transloco }}</h4>
              <rt-loading-state [progress]="0.62" [label]="'kit.loadingLabel' | transloco" />
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.legend' | transloco }}</h4>
              <rt-legend-marker
                [heading]="'kit.legendTitle' | transloco"
                [text]="'kit.legendText' | transloco"
              />
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.lines' | transloco }}</h4>
              <ol rt-list>
                @for (line of lines; track line.name) {
                  <li>
                    <button
                      rt-ranked-line
                      type="button"
                      [rank]="$index + 1"
                      [name]="line.name"
                      [length]="'kit.generationsShort' | transloco: { count: line.count }"
                      [reach]="line.year"
                      [legendaryLabel]="line.legendary ? ('kit.legendary' | transloco) : undefined"
                      [share]="line.count / 68"
                      [branch]="1"
                      [selected]="$first"
                    ></button>
                  </li>
                }
              </ol>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.thread' | transloco }}</h4>
              <rt-running-head
                [still]="true"
                [text]="'thread.position' | transloco: { generation: 13, count: 68 }"
              >
                <button rt-button type="button" variant="text">
                  {{ 'thread.toYou' | transloco }}
                </button>
              </rt-running-head>
              <rt-card padding="rows">
                <ol rt-thread [label]="'kit.thread' | transloco">
                  <li
                    rt-thread-row
                    detail="1518–1583"
                    [number]="'kit.you' | transloco"
                    [name]="person"
                    [origin]="true"
                    [branch]="1"
                  ></li>
                  <li
                    rt-thread-row
                    number="1"
                    detail="1490–1541"
                    link="/__kit"
                    [numberLabel]="'thread.generation' | transloco: { generation: 1 }"
                    [name]="longName"
                    [branch]="1"
                  ></li>
                  <li
                    rt-thread-gap
                    [label]="'thread.showAll' | transloco: { count: 73 }"
                    [expanded]="false"
                  ></li>
                  <li
                    rt-thread-row
                    number="2"
                    detail="c. 1452"
                    name="Tancredo de Monteniebla"
                    [numberLabel]="'thread.generation' | transloco: { generation: 2 }"
                    [branch]="1"
                    [legendary]="true"
                  >
                    <rt-event-note year="1492" [text]="'kit.eventText' | transloco" />
                    <rt-legend-marker
                      [heading]="'kit.legendTitle' | transloco"
                      [text]="'kit.legendText' | transloco"
                    />
                  </li>
                </ol>
              </rt-card>
              <rt-how-to-read
                [heading]="'reading.title' | transloco"
                [level]="5"
                [sentences]="['reading.thread.1' | transloco, 'reading.thread.2' | transloco]"
                [open]="true"
              />
            </rt-stack>

            <rt-stack>
              <h4 rtText="caption">{{ 'kit.portraits' | transloco }}</h4>
              <rt-stack direction="row">
                @for (size of portraitSizes; track size) {
                  <rt-portrait alt="" [size]="size" [source]="portrait" />
                }
              </rt-stack>
              <ul rt-list>
                @for (portrait of [portrait, undefined]; track $index) {
                  <li>
                    <button
                      rt-list-row
                      type="button"
                      kind="person"
                      detail="1712–1780"
                      [heading]="person"
                      [portrait]="portrait"
                    ></button>
                  </li>
                }
              </ul>
              <rt-person-header
                [level]="5"
                [name]="person"
                [lines]="['1712–1780']"
                [face]="{ portrait, initials: 'AM' }"
                [portraitAlt]="'person.portrait' | transloco: { name: person }"
              />
            </rt-stack>

            <rt-stack>
              <h4 rtText="caption">{{ 'kit.personPage' | transloco }}</h4>
              <rt-running-head kind="name" [still]="true" [text]="longName">
                <button rt-button rtRunningHeadBack type="button" variant="text">
                  <rt-icon name="arrow-left" />
                  {{ 'person.goBack' | transloco }}
                </button>
              </rt-running-head>
              <rt-person-header
                [level]="5"
                [name]="person"
                [lines]="['1712–1780']"
                [relation]="'relation.isThrough.fathersFather' | transloco: { kinship: '8.ª' }"
                [face]="{ initials: 'AM', branch: 1 }"
                [branch]="branches[0]"
                [way]="{ label: 'person.way' | transloco, steps: ['Fermín', 'Ofelia', 'Aldara'] }"
              >
                <rt-note icon="scroll-text" [text]="'person.unsourced' | transloco" />
              </rt-person-header>
              <rt-person-header
                name="Tancredo de Monteniebla"
                [level]="5"
                [lines]="['c. 1452']"
                [face]="{ initials: 'TM' }"
                [legendary]="true"
              />
              <rt-card [level]="5" [label]="'person.family' | transloco">
                <rt-family-figure
                  [testId]="'kit.' + theme + '.figure'"
                  [person]="{ name: 'Aldara', face: { initials: 'AM', branch: 1 } }"
                  [parents]="figure().parents"
                  [coParents]="figure().coParents"
                  [children]="figure().children"
                />
              </rt-card>
              <rt-viewer-row
                [label]="'viewer.seenAs' | transloco"
                [name]="longName"
                [action]="'viewer.change' | transloco"
              />
              <rt-section [level]="5" [heading]="'person.path' | transloco: { name: 'Aldara' }">
                <button
                  rt-disclosure
                  type="button"
                  [heading]="'person.through.fathersFather' | transloco: { name: branches[0].name }"
                  [branch]="1"
                  [expanded]="true"
                ></button>
                <ol
                  rt-thread
                  [compact]="true"
                  [label]="'person.path' | transloco: { name: 'Aldara' }"
                >
                  <li
                    rt-thread-row
                    stretch="begins"
                    detail="1990"
                    [name]="'kit.you' | transloco"
                    [origin]="true"
                    [branch]="1"
                  ></li>
                  <li
                    rt-thread-gap
                    [label]="'person.showSteps.other' | transloco: { count: 6 }"
                    [branch]="1"
                    [expanded]="false"
                  ></li>
                  <li
                    rt-thread-row
                    stretch="ends"
                    detail="1712–1780"
                    link="/__kit"
                    [name]="person"
                    [branch]="1"
                  ></li>
                </ol>
              </rt-section>
            </rt-stack>

            <rt-stack>
              <h4 rtText="caption">{{ 'kit.charts' | transloco }}</h4>
              <rt-chart-frame
                [level]="5"
                [attr.data-testid]="'kit.' + theme + '.branches'"
                [heading]="'kit.chart.branchTitle' | transloco"
                [measure]="'kit.chart.branchMeasure' | transloco"
                [viewLabel]="'kit.chart.view' | transloco"
                [chartLabel]="'kit.chart.chart' | transloco"
                [tableLabel]="'kit.chart.table' | transloco"
              >
                <rt-bar-chart rtChartView [bars]="generations" />
                <table rt-table rtChartTable>
                  <thead>
                    <tr>
                      <th scope="col">{{ 'kit.chart.grandparent' | transloco }}</th>
                      <th scope="col">{{ 'kit.chart.generations' | transloco }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (bar of generations; track bar.label) {
                      <tr>
                        <th scope="row">{{ bar.label }}</th>
                        <td>{{ bar.value }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </rt-chart-frame>
              <rt-chart-frame
                view="table"
                [level]="5"
                [heading]="'kit.chart.centuryTitle' | transloco"
                [measure]="'kit.chart.centuryMeasure' | transloco"
                [viewLabel]="'kit.chart.view' | transloco"
                [chartLabel]="'kit.chart.chart' | transloco"
                [tableLabel]="'kit.chart.table' | transloco"
              >
                <rt-bar-chart rtChartView [bars]="centuries" />
                <table rt-table rtChartTable>
                  <thead>
                    <tr>
                      <th scope="col">{{ 'kit.chart.century' | transloco }}</th>
                      <th scope="col">{{ 'kit.chart.people' | transloco }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (bar of centuries; track bar.label) {
                      <tr>
                        <th scope="row">{{ bar.label }}</th>
                        <td>{{ bar.value }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </rt-chart-frame>
              <rt-bar-chart [bars]="centuries" />
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.year' | transloco }}</h4>
              <rt-year-slider
                [label]="'timeline.year' | transloco"
                [min]="1100"
                [max]="2026"
                [position]="year()"
                [text]="'' + year()"
                minText="c. 1100"
                maxText="2026"
                [stepsLabel]="'timeline.steps' | transloco"
                [steps]="[
                  {
                    years: -10,
                    label: '−10',
                    name: ('timeline.earlier.other' | transloco: { count: 10 }),
                  },
                  {
                    years: 10,
                    label: '+10',
                    name: ('timeline.later.other' | transloco: { count: 10 }),
                  },
                ]"
                (positionChange)="year.set($event)"
              />
              <h4 rtText="caption">{{ 'kit.map' | transloco }}</h4>
              <rt-world-map
                [world]="world"
                [shades]="shades"
                [lines]="moves"
                [frame]="['PT', 'ES', 'FR', 'IT']"
                [selected]="mapCountry()"
                [label]="'map.drawing' | transloco"
                [keysLabel]="'map.keys' | transloco"
                [zoomInLabel]="'fan.zoomIn' | transloco"
                [zoomOutLabel]="'fan.zoomOut' | transloco"
                [fitLabel]="'map.fit' | transloco"
                [wholeLabel]="'map.whole' | transloco"
                [wholeScreenLabel]="'stage.whole' | transloco"
                (choose)="mapCountry.set($event)"
              />
              <rt-world-map-caption [text]="'map.allInView' | transloco" />
              <rt-world-map-legend [label]="'map.legend' | transloco" [entries]="mapLegend" />
              <rt-place-peek
                name="Glimoria"
                [label]="'map.selected' | transloco"
                [detail]="'map.births.other' | transloco: { count: 12 }"
                [people]="[
                  { id: 'a', name: 'Zelpha', face: { initials: 'ZG' } },
                  { id: 'b', name: 'Krellan', face: { initials: 'KV' } },
                ]"
                [peopleLabel]="'map.bornIn' | transloco: { country: 'Glimoria' }"
                [closeLabel]="'more.dismiss' | transloco"
              >
                <button rt-button type="button" variant="primary">
                  {{ 'map.seePeople' | transloco }}
                </button>
              </rt-place-peek>
              <rt-place-panel
                [label]="'map.panel' | transloco"
                [placeLabel]="'map.panelTab' | transloco"
                [listLabel]="'map.everyCountry' | transloco"
                [nowhereHeading]="'map.nowhereTitle' | transloco"
                [nowhereText]="'map.nowhereText' | transloco"
              />
              <h4 rtText="caption">{{ 'kit.sky' | transloco }}</h4>
              <rt-star-chart
                [sky]="sky"
                [names]="skyNames"
                [selected]="star()"
                [label]="'sky.chartLabel' | transloco"
                [keysLabel]="'sky.keys' | transloco"
                [zoomInLabel]="'fan.zoomIn' | transloco"
                [zoomOutLabel]="'fan.zoomOut' | transloco"
                [wholeLabel]="'fan.seeAll' | transloco"
                [wholeScreenLabel]="'stage.whole' | transloco"
                [poleName]="'sky.mark.pole' | transloco"
                (choose)="star.set($event)"
              />
              <rt-star-legend
                [label]="'sky.legend' | transloco"
                [entries]="[
                  { mark: 'pole', label: ('sky.mark.pole' | transloco) },
                  { mark: 'near', label: ('sky.mark.near' | transloco) },
                  { mark: 'far', label: ('sky.mark.far' | transloco) },
                  { mark: 'hollow', label: ('sky.mark.hollow' | transloco) },
                  { mark: 'double', label: ('sky.mark.double' | transloco) },
                ]"
              />
              <h4 rtText="caption">{{ 'kit.journey' | transloco }}</h4>
              <rt-journey-map
                [world]="world"
                [dots]="journeyDots"
                [before]="[[420, 330]]"
                [lines]="journeyLines"
                [label]="'journey.mapLabel' | transloco"
              >
                <span rtJourneyWords rtText="body">{{ 'journey.stayed' | transloco }}</span>
              </rt-journey-map>
              <rt-generation-river
                [columns]="journeyColumns"
                mode="size"
                [current]="generation()"
                [label]="'journey.river.label' | transloco"
                [keysLabel]="'journey.river.keys' | transloco"
                (choose)="generation.set($event)"
              />
              <rt-journey-legend
                [label]="'journey.legend' | transloco"
                [entries]="[
                  { mark: 1, label: 'MX' },
                  { mark: 2, label: 'ES' },
                  { mark: 3, label: 'FR' },
                  { mark: 4, label: 'IT' },
                  { mark: 5, label: 'PT' },
                  { mark: 'other', label: ('journey.mark.other' | transloco) },
                  { mark: 'unknown', label: ('journey.mark.unknown' | transloco) },
                  { mark: 'before', label: ('journey.mark.before' | transloco) },
                  { mark: 'route', label: ('journey.mark.route' | transloco) },
                ]"
              />
              <button
                rt-disclosure
                type="button"
                [heading]="'map.title' | transloco"
                detail="12"
                [country]="2"
                [expanded]="false"
              ></button>
              <h4 rtText="caption">{{ 'kit.familyTree' | transloco }}</h4>
              <rt-stage-frame
                [enterLabel]="'stage.enter' | transloco"
                [leaveLabel]="'stage.leave' | transloco"
              >
                <rt-family-tree
                  [drawing]="familyTree"
                  [label]="'familyTree.chartLabel' | transloco: { name: person }"
                  [keysLabel]="'familyTree.keys' | transloco"
                  [wholeLabel]="'familyTree.seeAll' | transloco"
                  [wholeScreenLabel]="'stage.whole' | transloco"
                  [focusLabel]="'familyTree.toFocus' | transloco"
                  [trailLabel]="'familyTree.trail' | transloco"
                  [generationLabel]="generationOf"
                  [zoomInLabel]="'fan.zoomIn' | transloco"
                  [zoomOutLabel]="'fan.zoomOut' | transloco"
                  [growLabel]="'familyTree.grow' | transloco"
                />
              </rt-stage-frame>
              <h4 rtText="caption">{{ 'kitLayout.chosen.title' | transloco }}</h4>
              <!-- As they stand in a page: /__kit/chosen. -->
              <rt-stage-frame
                [enterLabel]="'stage.enter' | transloco"
                [leaveLabel]="'stage.leave' | transloco"
              >
                <rt-person-peek
                  [label]="'person.chosen' | transloco"
                  [name]="person"
                  [face]="{ initials: 'AV' }"
                  detail="1874–1951"
                  [relation]="'relation.grandparent.fathersMother' | transloco"
                  [closeLabel]="'more.dismiss' | transloco"
                >
                  <a rt-button variant="primary" routerLink=".">{{
                    'fan.seePerson' | transloco
                  }}</a>
                </rt-person-peek>
              </rt-stage-frame>
              <rt-person-panel
                [label]="'person.panel' | transloco"
                [personLabel]="'person.panelTab' | transloco"
                [listLabel]="'person.everybody' | transloco"
                [nobodyHeading]="'person.nobodyTitle' | transloco"
                [nobodyText]="'person.nobodyText' | transloco"
                [seeListLabel]="'person.seeEverybody' | transloco"
              />
              <h4 rtText="caption">{{ 'kit.stepper' | transloco }}</h4>
              <rt-stepper
                [label]="'familyTree.generationsLabel' | transloco"
                [text]="'familyTree.generations.other' | transloco: { count: steps() }"
                [lessLabel]="'familyTree.fewer' | transloco"
                [moreLabel]="'familyTree.moreGenerations' | transloco"
                [least]="3"
                [most]="12"
                [value]="steps()"
                (valueChange)="steps.set($event)"
              />
              <h4 rtText="caption">{{ 'kit.ranking' | transloco }}</h4>
              <button
                rt-ranked-bar
                type="button"
                name="ES"
                value="1,204"
                [share]="1"
                [selected]="mapCountry() === 'ES'"
                (click)="mapCountry.set('ES')"
              ></button>
              <button
                rt-ranked-bar
                type="button"
                name="MT"
                value="6"
                [share]="0.005"
                [note]="'map.onlyGuess' | transloco"
                (click)="mapCountry.set('MT')"
              ></button>
              <h4 rtText="caption">{{ 'kit.numbered' | transloco }}</h4>
              <ol rt-list [attr.aria-label]="'kit.numbered' | transloco">
                <li>
                  <a
                    rt-numbered-row
                    routerLink="."
                    number="1"
                    [heading]="surname"
                    [detail]="'kit.row.aldara' | transloco"
                    [remark]="'surnames.order.recorded' | transloco: { text: surname + ' Tarn' }"
                    [mark]="'surnames.order.repeated' | transloco"
                    [branch]="branches[0]"
                  ></a>
                </li>
                <li>
                  <div
                    rt-numbered-row
                    number="2"
                    [missing]="true"
                    [heading]="'surnames.order.missing.person' | transloco"
                  ></div>
                </li>
                <li>
                  <button
                    rt-numbered-row
                    type="button"
                    number="3"
                    [heading]="surname"
                    [branch]="branches[1]"
                    [selected]="true"
                  ></button>
                </li>
              </ol>
              <rt-card padding="rows" [level]="5" [label]="'lineEnds.byWhom' | transloco">
                <ul rt-list>
                  @for (branch of branches; track branch.slot) {
                    <li>
                      <button
                        rt-branch-bar
                        type="button"
                        [name]="branch.name"
                        [value]="'' + 60 / branch.slot"
                        [share]="1 / branch.slot"
                        [branch]="branch.slot"
                        [selected]="branch.slot === 2"
                      ></button>
                    </li>
                  }
                </ul>
              </rt-card>
              <h4 rtText="caption">{{ 'kit.periods' | transloco }}</h4>
              <rt-period-bars
                selected="1701"
                [label]="'kit.periods' | transloco"
                [bars]="periods"
                [legend]="[
                  { slot: 1, label: branches[0].name },
                  { slot: 2, label: branches[1].name },
                  { slot: null, label: ('timeline.periods.others' | transloco) },
                ]"
              />
              <rt-chart-frame
                [level]="5"
                [heading]="'kit.lives' | transloco"
                [measure]="'timeline.line.measure' | transloco"
                [viewLabel]="'kit.chart.view' | transloco"
                [chartLabel]="'kit.chart.chart' | transloco"
                [tableLabel]="'kit.chart.table' | transloco"
              >
                <rt-life-bars
                  rtChartView
                  [level]="6"
                  [heading]="'timeline.line.generations' | transloco: { from: 13, to: 16 }"
                  [note]="'timeline.line.rule' | transloco: { year: '1748' }"
                  [bars]="lives"
                  [branch]="1"
                  [marks]="[{ at: 0.5, label: '1700' }]"
                  [rule]="0.62"
                  [legend]="{
                    recorded: ('timeline.line.recorded' | transloco),
                    estimated: ('timeline.line.estimated' | transloco),
                    legendary: ('timeline.line.legendary' | transloco),
                  }"
                />
                <p rtChartTable rtText="body">{{ person }}</p>
              </rt-chart-frame>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.fan' | transloco }}</h4>
              <rt-fan
                [attr.data-testid]="'kit.' + theme + '.fan'"
                [sectors]="sectors"
                [centre]="{ initials: ('fan.you' | transloco), you: true }"
                [selected]="place()"
                [label]="'fan.chartLabel' | transloco: { name: person }"
                [keysLabel]="'fan.keys' | transloco"
                [zoomInLabel]="'fan.zoomIn' | transloco"
                [zoomOutLabel]="'fan.zoomOut' | transloco"
                [resetLabel]="'fan.seeAll' | transloco"
                [wholeScreenLabel]="'stage.whole' | transloco"
                (choose)="place.set($event)"
              />
              <rt-fan-legend
                [label]="'fan.legend' | transloco"
                [entries]="[
                  { id: '1', tone: 'branch-1', slot: 1, label: branches[0].name, count: '12' },
                  { id: '5', tone: 'ramp-5', label: ('fan.age60' | transloco), count: '7' },
                  {
                    id: 'VA',
                    tone: 'marked',
                    code: 'VA',
                    label: 'Valdoria',
                    count: '9',
                    selected: true,
                  },
                  { id: '?', tone: 'unknown', label: ('fan.unknown' | transloco), count: '125' },
                ]"
              />
              <rt-generation-list
                [generations]="[
                  {
                    id: 1,
                    label: ('people.yours.1' | transloco),
                    short: ('people.short.1' | transloco),
                    people: [
                      {
                        id: '2',
                        name: person,
                        face: { initials: 'Z' },
                        detail: '1712–1780',
                        link: '/__kit',
                      },
                    ],
                  },
                  {
                    id: 2,
                    label: ('people.yours.2' | transloco),
                    short: ('people.short.2' | transloco),
                    people: [
                      { id: '4', name: person, face: { initials: 'Z', branch: 1 }, link: null },
                    ],
                  },
                ]"
                [label]="'fan.tableLabel' | transloco"
                [choiceLabel]="'people.which' | transloco"
                [value]="1"
              />
              <table rt-table [attr.aria-label]="'kit.fan' | transloco">
                <tbody>
                  <tr
                    rt-table-group
                    detail="2/4"
                    [columns]="2"
                    [heading]="'fan.generation.2' | transloco"
                  ></tr>
                  <tr>
                    <th scope="row">
                      <a
                        rt-table-person
                        routerLink="/__kit"
                        [name]="person"
                        [detail]="'kit.legendary' | transloco"
                      ></a>
                    </th>
                    <td rt-table-years years="1712–c.&nbsp;1780"></td>
                  </tr>
                </tbody>
              </table>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.tables' | transloco }}</h4>
              <rt-card padding="snug">
                <table
                  rt-table
                  [attr.data-testid]="'kit.' + theme + '.table'"
                  [attr.aria-label]="'kit.tables' | transloco"
                >
                  <thead>
                    <tr>
                      <th scope="col">{{ 'kit.table.person' | transloco }}</th>
                      <th scope="col">{{ 'kit.table.years' | transloco }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      rt-table-group
                      detail="2/4"
                      [columns]="2"
                      [heading]="'kit.table.group' | transloco"
                    ></tr>
                    <tr>
                      <th scope="row">
                        <a
                          rt-table-person
                          routerLink="/__kit"
                          name="Aurelio Montefrío"
                          [detail]="'kit.table.grandfather' | transloco"
                          [face]="{ initials: 'AM', branch: 1 }"
                        ></a>
                      </th>
                      <td rt-table-years years="1920–c.&nbsp;1968"></td>
                    </tr>
                    <tr>
                      <th scope="row">
                        <a
                          rt-table-person
                          routerLink="/__kit"
                          [name]="longName"
                          [detail]="'kit.table.grandmother' | transloco"
                          [face]="{ portrait: portrait }"
                        ></a>
                      </th>
                      <td rt-table-years years="1925–2004"></td>
                    </tr>
                  </tbody>
                </table>
              </rt-card>
            </rt-stack>

            <rt-stack gap="sm">
              <h4 rtText="caption">{{ 'kit.icons' | transloco }}</h4>
              <rt-stack direction="row">
                @for (icon of icons; track icon) {
                  <rt-icon [name]="icon" [label]="icon" />
                }
              </rt-stack>
            </rt-stack>
          </rt-stack>
        </rt-theme-frame>
      }
      <!-- After everything else: what is first in the kit is what the keyboard meets first. -->
      <rt-stack gap="sm" data-testid="kit.layout">
        <h3 rtText="label">{{ 'kitLayout.title' | transloco }}</h3>
        <p rtText="body" rtTextTone="secondary">{{ 'kitLayout.lead' | transloco }}</p>
        <ul rt-list>
          @for (page of layoutPages; track page.path) {
            <li>
              <a rt-list-row [routerLink]="page.path" [heading]="page.title | transloco"></a>
            </li>
          }
        </ul>
      </rt-stack>
      <rt-stack direction="row" data-testid="kit.navigationPage">
        <a rt-button variant="text" routerLink="/__kit/navigation">
          {{ 'kit.navigationPage' | transloco }}
        </a>
      </rt-stack>
    </rt-stack>
  `,
})
export default class KitPage {
  protected readonly links = [{ name: '24' }, { name: '26' }]
  private readonly texts = inject(PhraseTexts)
  protected readonly themes = ['light', 'dark'] as const
  protected readonly icons = ICON_NAMES
  protected readonly styles = TEXT_STYLES

  // Every person here is invented.
  /** The layout primitives need the whole screen: each has a page of its own. */
  protected readonly layoutPages = [
    { path: '/__kit/app-frame', title: 'kitLayout.appFrame.title' },
    { path: '/__kit/split', title: 'kitLayout.split.title' },
    { path: '/__kit/columns', title: 'kitLayout.columns.title' },
    { path: '/__kit/first-visit-frame', title: 'kitLayout.firstVisit.title' },
  ]
  protected readonly person = 'Aldara Montefrío'
  /** The five destinations as the rail and the bottom navigation take them: all lead to the kit. */
  protected readonly destinations = computed<Destination[]>(() =>
    (
      [
        ['home', 'house'],
        ['people', 'users'],
        ['places', 'map'],
        ['time', 'hourglass'],
        ['surnames', 'signature'],
      ] as const
    ).map(([id, icon]) => ({
      ...{ id, icon, path: id === 'home' ? '/__kit' : `/__kit/${id}`, exact: true },
      label: this.texts.key(`nav.${id}`),
      question: this.texts.key(`nav.question.${id}`),
    }))
  )
  protected readonly longName = 'Benigno Valdeluna de la Peñaluz y Monteniebla'
  protected readonly surname = 'Glimworth'
  protected readonly portraitSizes = ['small', 'medium', 'full'] as const
  protected readonly faceSizes = ['small', 'medium', 'large', 'xl'] as const
  /** One face of each kind: a portrait, the four tints, nobody's branch, and whoever looks. */
  protected readonly faces: { id: string; face: Face }[] = [
    { id: 'portrait', face: { portrait: { src: '/icons/icon-512.png', width: 512, height: 512 } } },
    { id: 'branch-1', face: { initials: 'AM', branch: 1 } },
    { id: 'branch-2', face: { initials: 'OV', branch: 2 } },
    { id: 'branch-3', face: { initials: 'FV', branch: 3 } },
    { id: 'branch-4', face: { initials: 'C', branch: 4 } },
    { id: 'none', face: { initials: 'GM' } },
    { id: 'you', face: { initials: 'AM', branch: 1, you: true } },
  ]
  protected readonly answer = signal<'me' | 'father' | 'notHere'>('me')
  protected readonly side = signal<'father' | 'mother'>('mother')
  protected readonly mode = signal('fan')
  protected readonly timeMode = signal('ends')
  protected readonly look = signal('light')
  protected readonly surnameCounts = ['2', '4', '8', '16', '32', '64'].map((count) => ({
    value: count,
    label: count,
  }))
  protected readonly surnameCount = signal('8')
  /** The icon of the app: no face belongs in the code. */
  protected readonly portrait = { src: '/icons/icon-512.png', width: 512, height: 512 }
  protected readonly branches: BranchRef[] = [
    { slot: 1, name: 'Aurelio' },
    { slot: 2, name: 'Ofelia' },
    { slot: 3, name: 'Fermín' },
    { slot: 4, name: 'Clotilde' },
  ]
  protected readonly year = signal(1712)
  protected readonly steps = signal(4)
  /** One card of each kind: with a portrait and without, drawn elsewhere, and the gaps. */
  protected readonly familyTree: TreeDrawing = {
    ancestors: [
      { ...this.card('1', this.person, 1951), generation: 0, child: -1 },
      { ...this.card('2', 'Aurelio Montefrío', 1920, true), generation: 1, child: 0 },
      { ...this.card('3', this.longName, 1925), generation: 1, child: 0 },
      { ...this.card('4', 'Orsavio de Monteniebla', 1890), generation: 2, child: 1 },
      { ...this.gapCard('5', 'unknown', '?'), generation: 2, child: 1 },
      {
        ...this.card('6', 'Orsavio de Monteniebla', 1890),
        ...{ key: '4', kind: 'reference', home: '4', lines: ['→ 4'], generation: 2, child: 2 },
      },
      { ...this.gapCard('7', 'unknown', '?'), generation: 2, child: 2 },
      { ...this.gapCard('4+', 'more', '+7'), generation: 3, child: 3 },
    ],
    partners: [this.card('p', 'Ginés Montefrío', 1949, true)],
    children: [
      { ...this.card('c', 'Ofelia Montefrío', 1980), partner: 0 },
      { ...this.card('d', 'Fermín Montefrío', 1984), partner: 0 },
    ],
  }
  protected readonly generationOf = (generation: number) => `${generation}`
  protected readonly star = signal<number | null>(3)
  /** Seven stars: the arrays run in parallel, and the first one is the pole. */
  protected readonly sky: StarSky = {
    x: [0, -0.18, 0.18, -0.42, -0.2, 0.44, -0.8],
    y: [0, -0.05, 0.02, -0.2, 0.45, 0.1, -0.35],
    hangsFrom: [-1, 0, 0, 1, 1, 2, 3],
    magnitudes: [1, 1, 1, 2, 2, 3, 4],
    isHollow: [0, 0, 0, 0, 0, 0, 1],
    isDouble: [0, 0, 0, 0, 1, 0, 0],
    radii: [0, 0.2, 0.47, 0.88],
    boundaries: [Math.PI],
  }
  protected readonly skyNames: StarName[] = [
    { lines: [this.surname], x: -0.55, y: -0.05, stars: 4 },
  ]
  /** Boxes in place of countries: the shapes belong to the page of the map. */
  protected readonly world: MapWorld = {
    ...{ width: 1000, height: 800, land: '', graticule: 'M0 400l1000 0M500 0l0 800' },
    outline: 'M0 0l1000 0 0 800-1000 0z',
    countries: [
      ...(
        [
          ['ES', 60, 420, 260],
          ['FR', 300, 80, 240],
          ['IT', 770, 260, 220],
          ['PT', 10, 460, 40],
        ] as const
      ).map(([code, x, y, side]) => ({
        code,
        point: [x + side / 2, y + side / 2] as const,
        box: [x, y, x + side, y + side] as const,
        path: `M${x} ${y}l${side} 0 0 ${side}-${side} 0z`,
      })),
      { code: 'MT', point: [860, 700] },
    ],
  }
  protected readonly shades: MapShade[] = [
    { code: 'ES', tone: 'class-4' },
    { code: 'FR', tone: 'class-2' },
    { code: 'IT', tone: 'guess' },
    { code: 'MT', tone: 'class-1' },
  ]
  protected readonly moves: MapLine[] = [
    { from: 'IT', to: 'ES', weight: 3 },
    { from: 'FR', to: 'IT', weight: 1 },
  ]
  protected readonly mapCountry = signal<string | null>('FR')
  protected readonly mapLegend: MapLegendEntry[] = [
    { id: '1', tone: 'class-1', label: '1–9' },
    { id: '2', tone: 'class-2', label: '10–99' },
    { id: '3', tone: 'class-3', label: '100–999' },
    { id: '4', tone: 'class-4', label: '1,000+' },
    { id: '5', tone: 'guess', label: '≈' },
    { id: '6', weight: 3, label: '100+' },
  ]
  protected readonly generation = signal(7)
  protected readonly journeyDots: JourneyDot[] = [
    { point: [190, 550], tone: 2, size: 3 },
    { point: [420, 200], tone: 3, size: 2 },
    { point: [985, 380], tone: 4, size: 1 },
    { point: [15, 480], tone: 5, size: 1 },
  ]
  protected readonly journeyLines: JourneyLine[] = [{ from: [190, 550], to: [420, 330], weight: 2 }]
  /** Few enough to fit: the page of the kit has nothing past its edge. */
  protected readonly journeyColumns = Array.from({ length: 10 }, (_, at) => ({
    bands: ([1, 2, 3, 4, 5, 'other', 'unknown'] as const).map((tone, band) => ({
      tone,
      count: 1 + ((at * (band + 2)) % 17),
    })),
  }))
  protected readonly periods = [
    { id: '1801', label: '1801–1850', text: '40', values: [24, 12, 4] },
    { id: '1701', label: '1701–1750', text: '96', values: [50, 30, 16] },
    { id: '1501', label: '1501–1550', text: '3', values: [3, 0, 0] },
  ].map(({ values, ...period }) => ({
    ...period,
    description: values.join(' · '),
    parts: ([1, 2, null] as const).map((slot, at) => ({ slot, value: values[at] })),
  }))
  protected readonly lives: LifeBar[] = [
    { id: 'a', name: this.person, start: 0.7, end: 0.95, guess: [false, false] },
    { id: 'b', name: this.longName, start: 0.5, end: 0.7, guess: [false, true] },
    { id: 'c', name: 'Ginés Montefrío', start: 0.35, end: 0.55, guess: [true, true] },
    { id: 'd', name: 'Orsavio de Monteniebla', start: 0, end: 0.2, guess: [true, false] },
  ].map(({ id, name, start, end, guess }) => ({
    ...{ id, name, detail: '1712–1780', link: '/__kit', legendary: id === 'd' },
    life: { start, end, startIsEstimate: guess[0], endIsEstimate: guess[1] },
  }))
  protected readonly lines = [
    { name: 'Orsavio de Monteniebla', count: 68, year: '50\u00a0a.\u00a0C.', legendary: true },
    { name: 'Ginés Montefrío', count: 19, year: '1430', legendary: false },
  ]
  protected readonly generations: Bar[] = [
    { label: 'Aurelio', value: 68, branch: 1 },
    { label: 'Ofelia', value: 31, branch: 2 },
    { label: 'Fermín', value: 22, branch: 3 },
    { label: 'Clotilde', value: 14, branch: 4 },
  ]
  protected readonly shares: ShareBar[] = [
    { id: 1, label: '8/8', share: 1 },
    { id: 2, label: '11/16', share: 11 / 16 },
    { id: 3, label: '1/4,096', share: 1 / 4096 },
    { id: 4, label: '0/32', share: 0 },
  ]
  protected readonly centuries: Bar[] = [
    { label: '≤ XV', value: 41, century: 1 },
    { label: 'XVI', value: 96, century: 2 },
    { label: 'XVII', value: 187, century: 3 },
    { label: 'XVIII', value: 342, century: 4 },
    { label: 'XIX', value: 415, century: 5 },
    { label: 'XX–XXI', value: 203, century: 6 },
  ]

  protected readonly doors = [
    { id: 'people', icon: 'users', count: '1,284' },
    { id: 'surnames', icon: 'signature', count: null },
  ] as const
  /** A portrait, initials, and a name of several words. */
  protected readonly album = computed<AlbumFamily>(() => {
    const you = this.texts.key('viewer.you')
    return {
      sides: [
        [this.relative('Aurelio', 1), this.relative('Ofelia', 2)],
        [this.relative('Fermín Baltasar', 3), this.relative('Clotilde', 4)],
      ],
      parents: [this.relative('Aldara'), this.relative('Ginés')],
      viewer: { ...this.relative(you), face: { initials: 'JB', you: true } },
    }
  })
  /** Somebody who is not in the tree, three steps below a couple that is. */
  protected readonly albumOfOneSide = computed<AlbumFamily>(() => {
    const missing = (name: string, note?: string): AlbumFace => ({
      ...{ face: { missing: true }, name, note },
    })
    const both = missing(this.texts.key('album.notInTree.both'))
    const one = this.texts.key('album.notInTree.one')
    return {
      sides: [both, both],
      parents: [
        missing(this.texts.key('kit.albumFather'), one),
        missing(this.texts.key('kit.albumMother'), one),
      ],
      viewer: { face: { initials: this.texts.key('viewer.you'), you: true }, name: '' },
      beyond: {
        ...{ side: 1, child: 0 },
        people: [this.relative('Fermín', 3), this.relative('Clotilde', 3)],
      },
    }
  })

  protected readonly river: RiverBranch[] = [
    { slot: 1, name: 'Aurelio', reach: 1 },
    { slot: 2, name: 'Ofelia', reach: 0.46 },
    { slot: 3, name: 'Fermín', reach: 0.32 },
    { slot: 4, name: 'Clotilde', reach: 0.2 },
  ]

  protected readonly figure = computed(() => {
    const word = (key: string) => this.texts.key(`person.word.${key}`)
    const one = (name: string, relation: string, face: Face): FigurePerson => ({
      ...{ id: name, name, fullName: `${name} Montefrío`, relation, face, link: '/__kit' },
    })
    const group = (id: string, people: FigurePerson[]): FigureGroup => ({
      ...{ id, label: this.texts.key(`person.${id}`), people },
    })
    return {
      parents: group('parents', [
        one('Aurelio', word('parent.male'), { initials: 'AM', branch: 1 }),
        one('Ofelia', word('parent.female'), { initials: 'OV' }),
      ]),
      coParents: group('coParents', [one('Ginés', word('coParent'), { initials: 'GM' })]),
      children: group('children', [
        one('Fermín Baltasar', word('child.male'), { portrait: this.portrait, initials: 'FM' }),
        one('Clotilde', word('child.female'), { initials: 'CM' }),
        one('Tancredo', word('child.male'), { initials: 'TM' }),
      ]),
    }
  })

  protected readonly foundPeople = computed<FoundPerson[]>(() => [
    {
      ...{ id: 'aldara', name: this.person, link: '/__kit', face: { initials: 'AM', branch: 2 } },
      ...{ detail: this.texts.key('kit.row.aldara'), found: [[7, 11]] },
    },
    {
      ...{ id: 'gines', name: 'Ginés Montefrío', link: '/__kit', face: { initials: 'GM' } },
      ...{ detail: '1801–1874', found: [[6, 10]] },
    },
  ])
  protected readonly foundSurnames = computed<FoundSurname[]>(() => [
    {
      ...{ surname: 'Montefrío', link: '/__kit' },
      detail: this.texts.key('search.surnameFound.other', { count: '31' }),
    },
  ])

  /** Every drawing of a card, and both of its formats. */
  protected readonly drawings: {
    id: string
    format: 'post' | 'story'
    drawing: ShareCardDrawing
  }[] = [
    {
      ...{ id: 'fanCard', format: 'story' },
      drawing: {
        ...{ kind: 'fan', generations: 7 },
        known: Array.from({ length: 254 }, (_, at) => at + 2).filter(
          (position) => position < 8 || (position * 7) % 3 !== 0
        ),
      },
    },
    {
      ...{ id: 'mapCard', format: 'post' },
      drawing: { kind: 'map', world: this.world, shades: this.shades, frame: ['ES', 'FR', 'IT'] },
    },
    {
      ...{ id: 'periodsCard', format: 'post' },
      drawing: {
        kind: 'periods',
        bars: [
          { label: '1701–1750', count: '96', share: 1, isChosen: false },
          { label: '1801–1850', count: '40', share: 0.42, isChosen: true },
        ],
      },
    },
    {
      ...{ id: 'generationsCard', format: 'story' },
      drawing: {
        kind: 'generations',
        rows: [
          { label: 'II', count: '4/4', share: 1, isChosen: false },
          { label: 'III', count: '7/8', share: 7 / 8, isChosen: true },
          { label: 'IV', count: '9/16', share: 9 / 16, isChosen: false },
        ],
      },
    },
    {
      ...{ id: 'ledgerCard', format: 'post' },
      drawing: {
        kind: 'ledger',
        entries: [this.surname, 'Montefrío', this.longName, '…'].map((text, at) => ({
          ...{ number: String(at + 1), text, isMissing: at === 3 },
        })),
      },
    },
    { ...{ id: 'stepsCard', format: 'story' }, drawing: { kind: 'steps', steps: 9 } },
  ]

  /** Every third place above the grandparents is a gap. */
  protected readonly sectors: FanSector[] = Array.from({ length: 254 }, (_, at) => at + 2)
    .filter((position) => position < 8 || (position * 7) % 3 !== 0)
    .map((position) => {
      const generation = 31 - Math.clz32(position)
      const slot = this.branches[(position >> Math.max(0, generation - 2)) % 4]
      return {
        position,
        key: String(position),
        tone:
          generation === 1
            ? 'ink'
            : generation === 2
              ? `crest-${slot.slot}`
              : `branch-${slot.slot}`,
        texts: generation === 2 ? [slot.name] : [],
      }
    })
  protected readonly place = signal<number | null>(8)

  /** The theme whose sheet is open, and so on for whatever else covers the page. */
  protected readonly sheet = signal<'light' | 'dark' | null>(null)
  protected readonly longSheet = signal<'light' | 'dark' | null>(null)
  protected readonly dialog = signal<'light' | 'dark' | null>(null)
  protected readonly tour = signal<'light' | 'dark' | null>(null)
  protected readonly tourStep = signal(0)
  private readonly tourWords = computed(() => {
    const say = (key: string) => this.texts.key(`tour.${key}`)
    return {
      card: {
        heading: say('places.title'),
        sentences: ['places.phone', 'places.each', 'places.lost'].map(say),
      },
      button: {
        heading: say('search.title'),
        sentences: ['search.type', 'search.accents'].map(say),
      },
    }
  })
  protected readonly tourLabels = computed(() =>
    tourLabels((key, params) => this.texts.key(key, params), this.tourStep() + 1, 3)
  )
  protected readonly menu = signal<'light' | 'dark' | null>(null)
  protected readonly passphrase = signal('río manso y pan caliente')
  protected readonly grandparent = signal('Aurelio')
  protected readonly chosen = signal(true)

  private relative(name: string, branch?: BranchSlot): AlbumFace {
    const portrait = branch === 1 ? this.portrait : undefined
    return { face: { initials: name[0], branch, portrait }, name, link: '/__kit' }
  }

  private card(id: string, name: string, year: number, hasPortrait = false): TreeMark {
    return {
      ...{ id, key: id, kind: 'person', name, label: name, lines: [String(year)] },
      shortNames: [name.split(' ')[0]],
      initials: name.replace(/\P{Lu}/gu, '').slice(0, 2),
      portrait: hasPortrait ? this.portrait : undefined,
      legendary: id === '4',
    }
  }

  private gapCard(id: string, kind: 'unknown' | 'more', text: string): TreeMark {
    return { ...{ id, key: id, kind, name: text, label: text, lines: [] }, shortNames: [text] }
  }

  /** The last one points at nothing, as in a page that has not loaded. */
  protected tourSteps(theme: 'light' | 'dark'): TourStepWords[] {
    const { card, button } = this.tourWords()
    return [
      { ...card, piece: `kit-${theme}-card` },
      { ...button, piece: `kit-${theme}-button`, corners: 'pill' },
      { ...card, piece: 'nowhere' },
    ]
  }
}
