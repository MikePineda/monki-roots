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
import { DeviceSharing } from '../../core/sharing/device_sharing'
import { TreeStore } from '../../core/tree/tree.store'
import type { SurnameLevel, SurnameOrder } from '../../core/tree/tree_view_models'
import { personPath } from '../../domain/address/person_path'
import { SURNAME_LEVELS, type OrderedSurname } from '../../domain/surnames/surname_order'
import { surnamesLine } from '../../domain/surnames/surnames_line'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtNumberedRowComponent } from '../../shared/ui/numbered-row/numbered-row.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPanelComponent } from '../../shared/ui/panel/panel.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { isDesktopWide } from '../../shared/ui/breakpoint/desktop-width'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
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
    RtCardComponent,
    RtStackComponent,
    RtSegmentedControlComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="md">
      <rt-segmented-control
        testId="surnames.level"
        [label]="'surnames.order.choose' | transloco"
        [options]="levels"
        [value]="chosen()"
        (valueChange)="choose($event)"
      />
      <p rtText="body" aria-live="polite" data-testid="surnames.orderSummary">{{ summary() }}</p>
      @if (rows().length > 0) {
        <rt-card padding="rows">
          <ol
            rt-list
            [attr.aria-label]="'surnames.order.list' | transloco: { total: order().positions }"
          >
            @for (row of rows(); track row.position) {
              <li>
                @if (row.key !== null && desktop()) {
                  <button
                    rt-numbered-row
                    type="button"
                    data-testid="surnames.inOrder"
                    [number]="row.number"
                    [heading]="row.heading"
                    [detail]="row.detail"
                    [remark]="row.remark"
                    [mark]="row.mark"
                    [branch]="row.branch"
                    [selected]="row.key === selected()"
                    (click)="selectedChange.emit(row.key)"
                  ></button>
                } @else if (row.link) {
                  <a
                    rt-numbered-row
                    data-testid="surnames.inOrder"
                    [inset]="desktop()"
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
                    [inset]="desktop()"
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
        </rt-card>
      }
      @if (order().hasGapsToFill) {
        <rt-note icon="feather" [text]="'surnames.order.gaps' | transloco" />
      }
      @if (line(); as line) {
        <rt-panel [level]="2" [heading]="'surnames.order.recite' | transloco">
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
    </rt-stack>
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
  /** The key of the surname the panel beside the list tells of, on a desktop. */
  readonly selected = input<string | null>(null)
  readonly selectedChange = output<string>()
  protected readonly desktop = isDesktopWide()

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
    const { surname, key, missing, person, kinship, branch, recorded, isRepeated } = entry
    const relation = texts.key('relation.short.is', { kinship: kinship[texts.phrases.language()] })
    return {
      position,
      key,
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
