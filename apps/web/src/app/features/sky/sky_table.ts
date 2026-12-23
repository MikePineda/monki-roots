import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { NO_CONSTELLATION } from '../../domain/sky/constellation'
import type { SkyChoice } from '../../domain/sky/sky_address'
import type { SkyChart } from '../../domain/sky/viewer_sky'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import { RtDisclosureComponent } from '../../shared/ui/disclosure/disclosure.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { ConstellationPanel } from './constellation_panel'
import { SkyTexts } from './sky_texts'

/** The chart in words: the nearest and each constellation, and the persons of the open one. */
@Component({
  selector: 'app-sky-table',
  imports: [ConstellationPanel, RtDisclosureComponent, RtListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul rt-list data-testid="sky.table" [attr.aria-label]="texts.key('sky.tableLabel')">
      @for (group of groups(); track group.at) {
        <li>
          <button
            rt-disclosure
            type="button"
            data-testid="sky.group"
            [heading]="group.heading"
            [detail]="group.detail"
            [branch]="group.slot"
            [expanded]="choice().open === group.at"
            (click)="toggle(group.at)"
          ></button>
          @if (choice().open === group.at) {
            <app-constellation-panel
              [constellation]="group.at"
              [nearest]="group.nearest"
              [deepest]="group.deepest"
              [starts]="group.starts"
              [generation]="choice().from"
              [pages]="choice().pages"
              (generationChange)="choose.emit({ from: $event, pages: 1 })"
              (pagesChange)="choose.emit({ pages: $event })"
            />
          }
        </li>
      }
    </ul>
  `,
})
export class SkyTable {
  protected readonly texts = inject(SkyTexts)

  readonly chart = input.required<SkyChart>()
  readonly choice = input.required<SkyChoice>()
  readonly choose = output<Partial<SkyChoice>>()

  protected readonly groups = computed(() => {
    const { constellations, ancestors, deepest } = this.chart()
    const others = constellations.reduce((sum, { stars }) => sum + stars, 0)
    return [
      {
        at: NO_CONSTELLATION,
        heading: this.texts.key('sky.nearest'),
        // The viewer is one of them.
        detail: this.texts.counted('sky.persons', ancestors + 1 - others),
        slot: null,
        starts: '',
        nearest: 0,
        deepest: Math.min(2, deepest),
      },
      ...constellations.map((constellation, index) => ({
        at: index + 1,
        heading: this.texts.constellation(constellation),
        detail: this.texts.constellationDetail(constellation),
        slot: GRANDPARENT_SLOTS[constellation.branch],
        starts: this.texts.startsAt(constellation),
        nearest: constellation.nearest,
        deepest: constellation.deepest,
      })),
    ]
  })

  protected toggle(at: number): void {
    this.choose.emit({ open: this.choice().open === at ? null : at, from: null, pages: 1 })
  }
}
