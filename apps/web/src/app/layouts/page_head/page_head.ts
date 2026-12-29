import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core'
import { ActivatedRoute, Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { ModeFocus } from '../../core/navigation/mode_focus'
import { CardSharing } from '../../core/sharing/card_sharing'
import { TreeStore } from '../../core/tree/tree.store'
import {
  DESTINATIONS,
  destination,
  modePath,
  type DestinationId,
} from '../../domain/address/destination'
import { treePath } from '../../domain/address/tree_path'
import { sayCard, type ShareCard } from '../../domain/sharing/share_card'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import {
  RtModeTabsComponent,
  type ModeTabColumns,
} from '../../shared/ui/mode-tabs/mode-tabs.component'
import { RtMoreOptionsComponent } from '../../shared/ui/more-options/more-options.component'
import { RtPageHeadComponent } from '../../shared/ui/page-head/page-head.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'

/** On a phone, three long labels are three equal columns and four are two. */
const COLUMNS: Partial<Record<DestinationId, ModeTabColumns>> = {
  people: 2,
  time: 3,
  surnames: 2,
}

/**
 * The head of a page of a tree: its title, "Más opciones" with the one "Compartir" of the
 * page, and the modes of its destination as tabs. A page says its title and gives the card
 * it can be shared as; where it lives (its destination and its mode) is in its route.
 *
 * "Más opciones" is there only when it holds something: the card, or what the page
 * projects (`options`). Without a card there is no "Compartir", never a disabled one.
 */
@Component({
  selector: 'app-page-head',
  imports: [
    RtCardComponent,
    RtListComponent,
    RtListRowComponent,
    RtModeTabsComponent,
    RtMoreOptionsComponent,
    RtPageHeadComponent,
    RtStackComponent,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-page-head [heading]="heading()" [lead]="lead()">
      @if (share() !== null || options()) {
        <rt-more-options
          rtPageHeadOptions
          data-testid="moreOptions"
          [label]="'nav.moreOptions' | transloco"
          [(open)]="open"
        >
          <rt-stack gap="sm">
            <ng-content />
            @if (share(); as card) {
              <rt-card padding="rows">
                <ul rt-list>
                  <li [attr.data-testid]="shareId()">
                    <button
                      rt-list-row
                      type="button"
                      kind="setting"
                      icon="share-2"
                      aria-haspopup="dialog"
                      data-testid="share.open"
                      [heading]="'share.action' | transloco"
                      [attr.aria-label]="'share.about' | transloco: { what: what() }"
                      (click)="shareCard(card)"
                    ></button>
                  </li>
                </ul>
              </rt-card>
            }
          </rt-stack>
        </rt-more-options>
      }
      @if (tabs(); as tabs) {
        <rt-mode-tabs
          rtPageHeadModes
          testId="modes"
          [label]="tabs.label"
          [tabs]="tabs.modes"
          [columns]="tabs.columns"
          [value]="tabs.chosen"
          (valueChange)="go($event)"
        />
      }
    </rt-page-head>
  `,
})
export class PageHead {
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly store = inject(TreeStore)
  private readonly sharing = inject(CardSharing)
  private readonly texts = inject(PhraseTexts)
  private readonly focus = inject(ModeFocus)
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly more = viewChild(RtMoreOptionsComponent)

  /** The title of the page: its one first heading. */
  readonly heading = input.required<string>()
  /** One sentence under it. */
  readonly lead = input<string>()
  /** What the page is shared as; `null` for what may not leave the app, or is not there yet. */
  readonly share = input<ShareCard | null>(null)
  /** Test id of the row that shares: `thread.share`. */
  readonly shareId = input<string>()
  /** The page projects options of its own into "Más opciones". */
  readonly options = input(false)

  protected readonly open = signal(false)
  protected readonly what = computed(() => {
    const card = this.share()
    return card === null ? '' : this.texts.say(card.headline)
  })

  /** The modes of the destination this page belongs to; `null` for a page without tabs. */
  protected readonly tabs = computed(() => {
    const { destination: id, mode } = this.route.snapshot.data
    if (!DESTINATIONS.includes(id as DestinationId)) return null
    const { modes } = destination(id as DestinationId)
    if (modes.length === 0) return null
    return {
      label: this.texts.key('nav.modes', { destination: this.texts.key(`nav.${id}`) }),
      modes: modes.map((one) => ({ value: one.id, label: this.texts.key(`nav.mode.${one.id}`) })),
      columns: COLUMNS[id as DestinationId] ?? ('row' as const),
      chosen: String(mode ?? ''),
      id: id as DestinationId,
    }
  })

  constructor() {
    // What it held went away, and it with it: it comes back closed.
    effect(() => {
      if (this.share() === null && !this.options()) this.open.set(false)
    })
    // The tab that was pressed went away with its page: the same tab of this one takes over.
    afterNextRender(() => {
      if (!this.focus.take()) return
      this.host.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus()
    })
  }

  /** Another mode is another page, and nothing of this one goes with it. */
  protected go(mode: string): void {
    const tabs = this.tabs()
    const path = tabs && modePath(tabs.id, mode)
    if (path === null || tabs === null || mode === tabs.chosen) return
    this.focus.expect()
    void this.router.navigateByUrl(`${treePath(this.store.slug() ?? '')}/${path}`)
  }

  /**
   * Closes "Más opciones" with the focus on its button, for a row that opens something else:
   * the row goes with what held it, and a sheet gives the focus back to where it was.
   */
  closeOptions(): void {
    this.more()?.focus()
    this.open.set(false)
  }

  /** Also for a page that offers it once more, beside what it shows. */
  shareCard(card: ShareCard): void {
    this.closeOptions()
    this.sharing.open(sayCard(card, (text) => this.texts.say(text)))
  }
}
