import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { lastValue } from '../../core/last_value'
import { DeviceSharing } from '../../core/sharing/device_sharing'
import { TreeStore } from '../../core/tree/tree.store'
import type { SurnameLevel, SurnameOrder } from '../../core/tree/tree_view_models'
import { personPath } from '../../domain/address/tree_path'
import { surnamesShareCard } from '../../domain/sharing/surnames_share_card'
import { SURNAME_LEVELS, type OrderedSurname } from '../../domain/surnames/surname_order'
import { surnamesLine } from '../../domain/surnames/surnames_line'
import { ShareButton } from '../../layouts/sharing/share_button'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtNumberedRowComponent } from '../../shared/ui/numbered-row/numbered-row.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPanelComponent } from '../../shared/ui/panel/panel.component'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { SurnameTexts } from './surname_texts'

/** "My eight surnames": how many are known, the line people recite, and who each one comes from. */
@Component({
  selector: 'app-surname-order-section',
  imports: [
    RouterLink,
    RtButtonComponent,
    RtListComponent,
    RtNoteComponent,
    RtNumberedRowComponent,
    RtPanelComponent,
    RtSectionComponent,
    RtSegmentedControlComponent,
    RtStackComponent,
    RtTextDirective,
    ShareButton,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-section [heading]="'surnames.order.title' | transloco">
      <p rtText="lead" aria-live="polite" data-testid="surnames.orderSummary">{{ summary() }}</p>
      @if (shareable(); as card) {
        <rt-stack direction="row">
          <app-share-button data-testid="surnames.share" [card]="card" />
        </rt-stack>
      }
      <rt-segmented-control
        testId="surnames.level"
        [label]="'surnames.order.choose' | transloco"
        [options]="levels"
        [value]="chosen()"
        (valueChange)="choose($event)"
      />
      @if (line(); as line) {
        <rt-panel [level]="3" [heading]="'surnames.order.recite' | transloco">
          <button
            rt-button
            rtPanelAction
            type="button"
            variant="text"
            data-testid="surnames.copy"
            (click)="copy(line)"
          >
            {{ 'surnames.order.copy' | transloco }}
          </button>
          <p rtText="lead" data-testid="surnames.line">{{ line }}</p>
          <p rtText="label" aria-live="polite" data-testid="surnames.copied">
            @if (notice() === 'copied') {
              {{ 'surnames.order.copied' | transloco }}
            } @else if (notice() === 'failed') {
              {{ 'surnames.order.copyFailed' | transloco }}
            }
          </p>
        </rt-panel>
      }
      @if (rows().length > 0) {
        <ol
          rt-list
          [attr.aria-label]="'surnames.order.list' | transloco: { total: order().positions }"
        >
          @for (row of rows(); track row.position) {
            <li>
              @if (row.link) {
                <a
                  rt-numbered-row
                  data-testid="surnames.inOrder"
                  [routerLink]="row.link"
                  [number]="row.number"
                  [heading]="row.heading"
                  [missing]="row.missing"
                  [detail]="row.detail"
                  [remark]="row.remark"
                  [mark]="row.mark"
                  [branch]="row.branch"
                ></a>
              } @else {
                <div
                  rt-numbered-row
                  data-testid="surnames.inOrder"
                  [number]="row.number"
                  [heading]="row.heading"
                  [missing]="true"
                  [detail]="row.detail"
                  [branch]="row.branch"
                ></div>
              }
            </li>
          }
        </ol>
      }
      @if (order().known < order().positions) {
        <rt-note icon="feather" [text]="'surnames.order.gaps' | transloco" />
      }
    </rt-section>
  `,
})
export class SurnameOrderSection {
  private readonly store = inject(TreeStore)
  private readonly device = inject(DeviceSharing)
  private readonly texts = inject(SurnameTexts)

  readonly order = input.required<SurnameOrder>()
  /** The one asked for, before its answer is here. */
  readonly level = input.required<SurnameLevel>()
  readonly levelChange = output<SurnameLevel>()

  protected readonly levels = SURNAME_LEVELS.map((level) => ({
    value: String(2 ** level),
    label: String(2 ** level),
  }))
  protected readonly chosen = computed(() => String(2 ** this.level()))
  /** What became of the last copy; nothing for another list. */
  protected readonly notice = linkedSignal<SurnameOrder, 'copied' | 'failed' | null>({
    source: this.order,
    computation: () => null,
  })

  protected readonly summary = computed(() => {
    const { positions, known, distinct } = this.order()
    const { texts } = this
    const total = texts.number(positions)
    if (known === 0) return texts.key('surnames.order.none', { total })
    const isWhole = known === positions
    const said = texts.key(`surnames.order.known.${isWhole ? 'all' : 'some'}`, {
      total,
      ...(isWhole ? {} : { known: texts.number(known) }),
    })
    if (known === 1) return texts.key('surnames.order.summaryShort', { known: said })
    const different = distinct === known ? 'all' : distinct === 1 ? 'same' : 'some'
    return texts.key('surnames.order.summary', {
      known: said,
      different: texts.key(
        `surnames.order.different.${different}`,
        different === 'some' ? { count: texts.number(distinct) } : {}
      ),
    })
  })
  protected readonly line = computed(() => surnamesLine(this.order().surnames))
  private readonly tellable = this.store.cardSurnames(() => this.order().level)
  private readonly lastTellable = lastValue(this.tellable)
  /** Of the dead alone. The one before stays while the next list is on its way. */
  protected readonly shareable = computed(() => {
    const surnames = this.lastTellable()
    return surnames ? surnamesShareCard(surnames, this.texts.phrases.language()) : null
  })
  protected readonly rows = computed(() =>
    this.order().surnames.map((entry, position) => this.row(entry, position))
  )

  protected choose(count: string): void {
    const level = SURNAME_LEVELS.find((one) => String(2 ** one) === count)
    if (level !== undefined) this.levelChange.emit(level)
  }

  protected async copy(line: string): Promise<void> {
    const order = this.order()
    const isCopied = await this.device.copy(line)
    if (this.order() === order) this.notice.set(isCopied ? 'copied' : 'failed')
  }

  private row(entry: OrderedSurname, position: number) {
    const { texts } = this
    const { surname, missing, person, kinship, branch, recorded, isRepeated } = entry
    const relation = texts.key('relation.short.is', { kinship: kinship[texts.phrases.language()] })
    return {
      position,
      number: texts.number(position + 1),
      heading: surname ?? texts.key(`surnames.order.missing.${missing}`),
      missing: surname === null,
      detail: person === null ? relation : `${texts.person(person)} · ${relation}`,
      remark:
        recorded === null ? undefined : texts.key('surnames.order.recorded', { text: recorded }),
      mark: isRepeated ? texts.key('surnames.order.repeated') : undefined,
      branch: texts.branch(branch),
      link: person && personPath(this.store.slug() ?? '', person.id),
    }
  }
}
