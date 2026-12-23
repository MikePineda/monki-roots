import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { lastValue } from '../../core/last_value'
import { focusFirstLinkWhen } from '../../core/navigation/focus_when'
import { TreeStore } from '../../core/tree/tree.store'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { BirthsRows } from './births_rows'

/** A page after the first of those born in a country, which it asks the worker for. */
@Component({
  selector: 'app-births-part',
  imports: [BirthsRows, RtButtonComponent, RtLoadingStateComponent, RtNoteComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (answer.error()) {
      <rt-note icon="circle-alert" [text]="'lineEnds.failed' | transloco" />
      <button rt-button type="button" (click)="store.restart()">
        {{ 'tree.retry' | transloco }}
      </button>
    } @else if (rows(); as rows) {
      <app-births-rows [rows]="rows" [label]="label()" [continues]="true" />
    } @else {
      <rt-loading-state [label]="'map.loading' | transloco" />
    }
  `,
})
export class BirthsPart {
  protected readonly store = inject(TreeStore)

  readonly countryCode = input.required<string>()
  readonly century = input.required<number | null>()
  /** From 1: the first page comes with the count. */
  readonly page = input.required<number>()
  readonly label = input.required<string>()
  /** Just asked for: the reader goes on from its first person. */
  readonly takesFocus = input(false)

  protected readonly answer = this.store.bornInCountry(() => ({
    countryCode: this.countryCode(),
    century: this.century(),
    page: this.page(),
  }))
  private readonly shown = lastValue(this.answer)
  protected readonly rows = computed(() => this.shown()?.rows)

  constructor() {
    focusFirstLinkWhen(() => this.takesFocus() && this.rows() !== undefined)
  }
}
