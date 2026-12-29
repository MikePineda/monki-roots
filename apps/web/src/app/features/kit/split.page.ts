import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PreferencesComponent } from '../../layouts/preferences/preferences'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtPanelComponent } from '../../shared/ui/panel/panel.component'
import {
  RtSplitComponent,
  type SplitKind,
  type SplitOnPhone,
} from '../../shared/ui/split/split.component'
import { RtSplitLastDirective } from '../../shared/ui/split/split-last.directive'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { KitFrame } from './kit_frame'

/**
 * `rt-split` inside the frame of the app, in each of its kinds and with each thing a phone
 * may show of it (`/__kit/split`, development only). It is the last thing of a page that
 * fills its frame, so a stage and its panel reach the foot of the window.
 */
@Component({
  selector: 'app-kit-split',
  imports: [
    KitFrame,
    PreferencesComponent,
    RouterLink,
    RtButtonComponent,
    RtListComponent,
    RtListRowComponent,
    RtPanelComponent,
    RtSplitComponent,
    RtSplitLastDirective,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-kit-frame>
      <rt-stack fill>
        <h1 rtText="display">{{ 'kitLayout.split.title' | transloco }}</h1>
        <p rtText="body" rtTextTone="secondary">{{ 'kitLayout.split.lead' | transloco }}</p>
        <app-preferences scope="shell" />
        <rt-stack gap="sm">
          <p rtText="label" id="kit-split-kind">{{ 'kitLayout.split.kind.label' | transloco }}</p>
          <rt-stack direction="row" gap="sm" role="group" aria-labelledby="kit-split-kind">
            @for (option of kinds; track option) {
              <button
                rt-button
                type="button"
                [attr.data-testid]="'kitLayout.split.kind.' + option"
                [pressed]="kind() === option"
                (click)="kind.set(option)"
              >
                {{ 'kitLayout.split.kind.' + option | transloco }}
              </button>
            }
          </rt-stack>
        </rt-stack>
        <rt-stack gap="sm">
          <p rtText="label" id="kit-split-phone">
            {{ 'kitLayout.split.phone.label' | transloco }}
          </p>
          <rt-stack direction="row" gap="sm" role="group" aria-labelledby="kit-split-phone">
            @for (option of onPhone; track option) {
              <button
                rt-button
                type="button"
                [attr.data-testid]="'kitLayout.split.phone.' + option"
                [pressed]="phone() === option"
                (click)="phone.set(option)"
              >
                {{ 'kitLayout.split.phone.' + option | transloco }}
              </button>
            }
          </rt-stack>
        </rt-stack>
        <rt-split data-testid="kitLayout.split" [kind]="kind()" [phone]="phone()">
          <p rtText="label">{{ 'kitLayout.split.main' | transloco }}</p>
          <rt-panel
            data-testid="kitLayout.split.main"
            [heading]="'kitLayout.split.main' | transloco"
          >
            <ul rt-list>
              <li>
                <a
                  rt-list-row
                  routerLink="/__kit"
                  [heading]="'kitLayout.row' | transloco: { n: 1 }"
                ></a>
              </li>
            </ul>
          </rt-panel>
          @if (kind() === 'column') {
            <ng-template rtSplitLast>
              <p rtText="label" data-testid="kitLayout.split.last">
                {{ 'kitLayout.split.last' | transloco }}
              </p>
            </ng-template>
          }
          <p rtSplitSide rtText="label">{{ 'kitLayout.split.side' | transloco }}</p>
          <rt-panel
            rtSplitSide
            data-testid="kitLayout.split.side"
            [heading]="'kitLayout.split.side' | transloco"
          >
            <ul rt-list>
              <li>
                <a
                  rt-list-row
                  routerLink="/__kit"
                  [heading]="'kitLayout.row' | transloco: { n: 2 }"
                ></a>
              </li>
            </ul>
          </rt-panel>
        </rt-split>
      </rt-stack>
    </app-kit-frame>
  `,
})
export default class SplitPage {
  protected readonly kinds: readonly SplitKind[] = ['panel', 'column', 'person']
  protected readonly onPhone: readonly SplitOnPhone[] = ['both', 'main', 'side']
  protected readonly kind = signal<SplitKind>('panel')
  protected readonly phone = signal<SplitOnPhone>('both')
}
