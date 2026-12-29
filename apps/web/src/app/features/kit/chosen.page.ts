import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { PreferencesComponent } from '../../layouts/preferences/preferences'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import type { TreeDrawing, TreeMark } from '../../shared/ui/family-tree/family-tree-marks'
import { RtFamilyTreeComponent } from '../../shared/ui/family-tree/family-tree.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import type { PanelPerson } from '../../shared/ui/person-panel/panel-person'
import {
  RtPersonPanelComponent,
  type PanelView,
} from '../../shared/ui/person-panel/person-panel.component'
import { RtPersonPeekComponent } from '../../shared/ui/person-peek/person-peek.component'
import { RtSplitComponent } from '../../shared/ui/split/split.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtStageFrameComponent } from '../../shared/ui/stage-frame/stage-frame.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { KitFrame } from './kit_frame'

/**
 * `rt-person-peek` over the foot of a drawing and `rt-person-panel` beside it, with somebody
 * and with nobody (`/__kit/chosen`, development only). Every person here is invented.
 */
@Component({
  selector: 'app-kit-chosen',
  imports: [
    KitFrame,
    PreferencesComponent,
    RouterLink,
    RtButtonComponent,
    RtFamilyTreeComponent,
    RtListComponent,
    RtListRowComponent,
    RtPersonPanelComponent,
    RtPersonPeekComponent,
    RtSplitComponent,
    RtStackComponent,
    RtStageFrameComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-kit-frame>
      <rt-stack fill>
        <h1 rtText="display">{{ 'kitLayout.chosen.title' | transloco }}</h1>
        <p rtText="body" rtTextTone="secondary">{{ 'kitLayout.chosen.lead' | transloco }}</p>
        <app-preferences scope="shell" />
        <rt-stack
          direction="row"
          gap="sm"
          role="group"
          [attr.aria-label]="'kitLayout.chosen.case' | transloco"
        >
          @for (option of cases; track option) {
            <button
              rt-button
              type="button"
              [attr.data-testid]="'kitLayout.chosen.' + option"
              [pressed]="shown() === option"
              (click)="shown.set(option)"
            >
              {{ 'kitLayout.chosen.' + option | transloco }}
            </button>
          }
        </rt-stack>
        <rt-split kind="panel" [phone]="view() === 'list' ? 'side' : 'main'">
          <rt-stage-frame
            [enterLabel]="'stage.enter' | transloco"
            [leaveLabel]="'stage.leave' | transloco"
          >
            <rt-family-tree
              [drawing]="drawing"
              [label]="'familyTree.chartLabel' | transloco: { name }"
              [keysLabel]="'familyTree.keys' | transloco"
              [trailLabel]="'familyTree.trail' | transloco"
              [generationLabel]="generationOf"
              [wholeLabel]="'familyTree.seeAll' | transloco"
              [wholeScreenLabel]="'stage.whole' | transloco"
              [focusLabel]="'familyTree.toFocus' | transloco"
              [zoomInLabel]="'fan.zoomIn' | transloco"
              [zoomOutLabel]="'fan.zoomOut' | transloco"
              [growLabel]="'familyTree.grow' | transloco"
            />
            @if (person(); as person) {
              <rt-person-peek
                data-testid="kitLayout.peek"
                [label]="'person.chosen' | transloco"
                [name]="person.name"
                [face]="person.face"
                [detail]="person.lines[0]"
                [relation]="person.relation"
                [branch]="person.branch"
                [closeLabel]="'more.dismiss' | transloco"
                (dismiss)="shown.set('nobody')"
              >
                <a rt-button variant="primary" routerLink="/__kit">{{
                  'fan.seePerson' | transloco
                }}</a>
              </rt-person-peek>
            }
          </rt-stage-frame>
          <rt-person-panel
            rtSplitSide
            data-testid="kitLayout.panel"
            [label]="'person.panel' | transloco"
            [personLabel]="person() ? 'Zelpha' : ('person.panelTab' | transloco)"
            [listLabel]="'person.everybody' | transloco"
            [person]="person()"
            [nobodyHeading]="'person.nobodyTitle' | transloco"
            [nobodyText]="'person.nobodyText' | transloco"
            [seeListLabel]="'person.seeEverybody' | transloco"
            [(view)]="view"
          >
            <a rtPanelActions rt-button variant="primary" routerLink="/__kit">{{
              'fan.seePerson' | transloco
            }}</a>
            <button rtPanelActions rt-button type="button" variant="text">
              {{ 'fan.backToYou' | transloco }}
            </button>
            <ul rtPanelList rt-list>
              @for (n of [1, 2, 3]; track n) {
                <li>
                  <a
                    rt-list-row
                    routerLink="/__kit"
                    [heading]="'kitLayout.row' | transloco: { n }"
                  ></a>
                </li>
              }
            </ul>
          </rt-person-panel>
        </rt-split>
      </rt-stack>
    </app-kit-frame>
  `,
})
export default class ChosenPage {
  private readonly texts = inject(PhraseTexts)

  protected readonly cases = ['person', 'nobody'] as const
  protected readonly shown = signal<'person' | 'nobody'>('person')
  protected readonly view = signal<PanelView>('person')
  protected readonly name = 'Zelpha Glimworth'
  protected readonly generationOf = String

  protected readonly drawing: TreeDrawing = {
    ancestors: [
      { ...somebody('1', this.name), generation: 0, child: -1 },
      { ...somebody('2', 'Krellan Glimworth'), generation: 1, child: 0 },
      { ...somebody('3', 'Quorina Ñandrél'), generation: 1, child: 0 },
    ],
    partners: [],
    children: [],
  }

  protected readonly person = computed<PanelPerson | null>(() => {
    if (this.shown() === 'nobody') return null
    const key = (name: string) => this.texts.key(name)
    return {
      name: this.name,
      face: { initials: 'ZG', branch: 2 },
      lines: ['1874–1951', 'Port Glimmer'],
      relation: this.texts.key('relation.grandparent.fathersMother'),
      branch: { slot: 2, name: key('cover.grandparent.fathersMother') },
      way: { label: key('person.way'), steps: [key('person.you'), 'Krellan', 'Zelpha'] },
      groups: [
        {
          ...{ id: 'parents', label: key('person.parents') },
          people: [
            { id: 'a', name: 'Aldara Vexlantis', face: { initials: 'AV', branch: 2 } },
            { id: 'b', name: 'Orbo Vexlantis', face: { missing: true }, isFixed: true },
          ],
        },
        {
          ...{ id: 'children', label: key('person.children') },
          people: [
            { id: 'c', name: 'Krellan Glimworth', face: { initials: 'KG' }, detail: '1901–1970' },
          ],
        },
      ],
    }
  })
}

function somebody(id: string, name: string): TreeMark {
  return {
    ...{ id, key: id, kind: 'person', name, label: name, lines: [] },
    shortNames: [name.split(' ')[0]],
    initials: name.replace(/\P{Lu}/gu, '').slice(0, 2),
  }
}
