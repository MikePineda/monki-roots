import { ChangeDetectionStrategy, Component, computed, inject, model, signal } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
import {
  FACTS_PATH,
  JOURNEY_PATH,
  FAMILY_TREE_PATH,
  LINE_ENDS_PATH,
  MAP_PATH,
  STAR_CHART_PATH,
  SURNAMES_PATH,
  TIMELINE_PATH,
  treePath,
} from '../../domain/address/tree_path'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtSheetComponent } from '../../shared/ui/sheet/sheet.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { ViewerChoice } from '../people/viewer_choice'
import { PreferencesComponent } from '../preferences/preferences'
import { AssistantSection } from './assistant_section'

type Closing = 'idle' | 'closing' | 'offline' | 'failed'

/** What "Más" opens: the views without a place in the bar, who looks at the tree, theme, language and the way out of the tree. */
@Component({
  selector: 'app-more-sheet',
  imports: [
    AssistantSection,
    PreferencesComponent,
    RouterLink,
    RtButtonComponent,
    RtListComponent,
    RtListRowComponent,
    RtNoteComponent,
    RtSheetComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
    ViewerChoice,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-sheet
      data-testid="more"
      [heading]="'more.title' | transloco"
      [closeLabel]="'more.dismiss' | transloco"
      [(open)]="open"
    >
      <rt-stack gap="lg">
        <ul rt-list [attr.aria-label]="'more.views' | transloco">
          <li>
            <a
              rt-list-row
              icon="users"
              data-testid="more.familyTree"
              [routerLink]="links().familyTree"
              [heading]="'familyTree.title' | transloco"
              [detail]="'familyTree.detail' | transloco"
              (click)="open.set(false)"
            ></a>
          </li>
          <li>
            <a
              rt-list-row
              icon="book-open"
              data-testid="more.facts"
              [routerLink]="links().facts"
              [heading]="'facts.title' | transloco"
              [detail]="'facts.detail' | transloco"
              (click)="open.set(false)"
            ></a>
          </li>
          <li>
            <a
              rt-list-row
              icon="scroll-text"
              data-testid="more.surnames"
              [routerLink]="links().surnames"
              [heading]="'surnames.title' | transloco"
              [detail]="'surnames.detail' | transloco"
              (click)="open.set(false)"
            ></a>
          </li>
          <li>
            <a
              rt-list-row
              icon="star"
              data-testid="more.sky"
              [routerLink]="links().sky"
              [heading]="'sky.title' | transloco"
              [detail]="'sky.detail' | transloco"
              (click)="open.set(false)"
            ></a>
          </li>
          <li>
            <a
              rt-list-row
              icon="route"
              data-testid="more.lineEnds"
              [routerLink]="links().lineEnds"
              [heading]="'lineEnds.title' | transloco"
              [detail]="'lineEnds.detail' | transloco"
              (click)="open.set(false)"
            ></a>
          </li>
          <li>
            <a
              rt-list-row
              icon="map"
              data-testid="more.map"
              [routerLink]="links().map"
              [heading]="'map.title' | transloco"
              [detail]="'map.detail' | transloco"
              (click)="open.set(false)"
            ></a>
          </li>
          <li>
            <a
              rt-list-row
              icon="hourglass"
              data-testid="more.timeline"
              [routerLink]="links().timeline"
              [heading]="'timeline.title' | transloco"
              [detail]="'timeline.detail' | transloco"
              (click)="open.set(false)"
            ></a>
          </li>
          <li>
            <a
              rt-list-row
              icon="globe"
              data-testid="more.journey"
              [routerLink]="links().journey"
              [heading]="'journey.title' | transloco"
              [detail]="'journey.detail' | transloco"
              (click)="open.set(false)"
            ></a>
          </li>
        </ul>
        @if (open()) {
          <app-viewer-choice (leave)="open.set(false)" />
        }
        <app-preferences scope="more" [listed]="true" />
        @if (connectorUrl(); as address) {
          <app-assistant-section [address]="address" />
        }
        <rt-stack gap="sm">
          <button
            rt-button
            type="button"
            data-testid="more.close"
            [loading]="closing() === 'closing'"
            [loadingLabel]="'more.closing' | transloco"
            (click)="close()"
          >
            {{ 'more.close' | transloco }}
          </button>
          <p rtText="label">{{ 'more.closeDetail' | transloco }}</p>
          <div aria-live="polite">
            @if (closing() === 'offline') {
              <rt-note icon="circle-alert" [text]="'more.closeOffline' | transloco" />
            } @else if (closing() === 'failed') {
              <rt-note icon="circle-alert" [text]="'more.closeFailed' | transloco" />
            }
          </div>
        </rt-stack>
      </rt-stack>
    </rt-sheet>
  `,
})
export class MoreSheet {
  private readonly gate = inject(TreeGate)
  private readonly store = inject(TreeStore)

  readonly open = model(false)
  protected readonly connectorUrl = this.gate.connectorUrl
  protected readonly links = computed(() => {
    const tree = treePath(this.store.slug() ?? '')
    return {
      facts: `${tree}/${FACTS_PATH}`,
      familyTree: `${tree}/${FAMILY_TREE_PATH}`,
      lineEnds: `${tree}/${LINE_ENDS_PATH}`,
      map: `${tree}/${MAP_PATH}`,
      sky: `${tree}/${STAR_CHART_PATH}`,
      surnames: `${tree}/${SURNAMES_PATH}`,
      timeline: `${tree}/${TIMELINE_PATH}`,
      journey: `${tree}/${JOURNEY_PATH}`,
    }
  })
  protected readonly closing = signal<Closing>('idle')

  protected async close(): Promise<void> {
    this.closing.set('closing')
    const { kind } = await this.gate.close()
    this.closing.set(kind === 'locked' ? 'idle' : kind)
    if (kind === 'locked') this.open.set(false)
  }
}
