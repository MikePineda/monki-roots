import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { GrandparentBranch } from '@monkiroots/shared'
import { lastValue } from '../../core/last_value'
import { focusFirstLinkWhen } from '../../core/navigation/focus_when'
import { TreeStore } from '../../core/tree/tree.store'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { AliveRows } from './alive_rows'

/** A page after the first of those who were alive in a year, which it asks the worker for. */
@Component({
  selector: 'app-alive-part',
  imports: [AliveRows, RtButtonComponent, RtLoadingStateComponent, RtNoteComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (answer.error()) {
      <rt-note icon="circle-alert" [text]="'lineEnds.failed' | transloco" />
      <button rt-button type="button" (click)="store.restart()">
        {{ 'tree.retry' | transloco }}
      </button>
    } @else if (rows(); as rows) {
      <app-alive-rows
        [rows]="rows"
        [label]="label()"
        [names]="names()"
        [year]="year()"
        [until]="until()"
        [continues]="true"
      />
    } @else {
      <rt-loading-state [label]="'timeline.loading' | transloco" />
    }
  `,
})
export class AlivePart {
  protected readonly store = inject(TreeStore)

  readonly year = input.required<number>()
  readonly until = input.required<number>()
  /** From 1: the first page comes with the count. */
  readonly page = input.required<number>()
  readonly label = input.required<string>()
  readonly names = input.required<Record<GrandparentBranch, string>>()
  /** Just asked for: the reader goes on from its first person. */
  readonly takesFocus = input(false)

  protected readonly answer = this.store.aliveInYear(() => ({
    year: this.year(),
    page: this.page(),
  }))
  private readonly shown = lastValue(this.answer)
  protected readonly rows = computed(() => this.shown()?.rows)

  constructor() {
    focusFirstLinkWhen(() => this.takesFocus() && this.rows() !== undefined)
  }
}
