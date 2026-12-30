import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import { Router, RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import type { FeedbackEntry, FeedbackState, VisitorRecord } from '@monkiroots/shared'
import { UnfinishedWork } from '../../core/app_update/unfinished_work'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { onComeBack } from '../../core/navigation/come_back'
import { focusOnceDrawn } from '../../core/navigation/focus_once_drawn'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
import { KeeperInbox } from '../../core/visitor/keeper_inbox'
import { NewNotes } from '../../core/visitor/new_notes'
import { YOU_PATH, treePath } from '../../domain/address/tree_path'
import { INBOX_LISTS, inboxList, NOTES_QUERY, type InboxList } from '../../domain/inbox/inbox_list'
import { newsWords } from '../../domain/inbox/news_words'
import { InviteSheet } from '../../layouts/inviting/invite_sheet'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtModeTabsComponent } from '../../shared/ui/mode-tabs/mode-tabs.component'
import { RtPageHeadComponent } from '../../shared/ui/page-head/page-head.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { entryCards } from './entry_cards'
import { EraseSheet, type ToErase } from './erase_sheet'
import type { CardWork, InboxCard } from './inbox_card'
import { InboxList as InboxCards } from './inbox_list'
import { InboxRows } from './inbox_rows'
import { noteCards } from './note_cards'
import { PagedRows } from './paged_rows'

/**
 * "Buzón", for whoever keeps the tree and nobody else: who came in and who they said they
 * are, and the notes. For a guest the address has no page (`keeperRoute`); a tree that is
 * entered again as a guest while this one is open leads to where that address does.
 *
 * What people typed is about living people. It is in the memory of this page while it is
 * shown and nowhere else: neither on the device, nor in the address or the title. The page
 * goes when the tree is locked, here or in another tab, and it goes with it.
 */
@Component({
  selector: 'app-inbox',
  imports: [
    EraseSheet,
    InboxCards,
    InboxRows,
    InviteSheet,
    RouterLink,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtIconComponent,
    RtLoadingStateComponent,
    RtModeTabsComponent,
    RtPageHeadComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isKeeper()) {
      <rt-stack gap="md">
        <rt-page-head [heading]="'inbox.title' | transloco" [lead]="'inbox.lead' | transloco">
          <a rtPageHeadBack rt-button variant="text" data-testid="inbox.back" [routerLink]="you()">
            <rt-icon name="arrow-left" />
            {{ 'inbox.back' | transloco }}
          </a>
          <rt-mode-tabs
            rtPageHeadModes
            testId="inbox.list"
            panel="inbox-panel"
            [columns]="2"
            [label]="'inbox.lists' | transloco"
            [tabs]="tabs()"
            [value]="shown()"
            (valueChange)="show($event)"
          />
        </rt-page-head>
        <p rtText="body" role="status" data-testid="inbox.said">{{ said() }}</p>
        <!-- Takes the focus when what had it is gone with its card. -->
        <section
          #panel
          id="inbox-panel"
          role="tabpanel"
          tabindex="-1"
          [attr.aria-label]="'inbox.' + shown() | transloco"
        >
          <app-inbox-rows [rows]="rows()" (more)="more()" (again)="again()">
            <app-inbox-list
              [cards]="cards()"
              [work]="work()"
              (mark)="mark($event)"
              (erase)="askToErase($event)"
            />
            @if (shown() === 'entries') {
              <rt-empty-state
                inboxEmpty
                data-testid="inbox.empty"
                icon="users"
                [heading]="'inbox.noEntriesTitle' | transloco"
                [text]="'inbox.noEntriesText' | transloco"
              >
                <button
                  rt-button
                  type="button"
                  variant="primary"
                  aria-haspopup="dialog"
                  data-testid="inbox.invite"
                  (click)="inviting.set(true)"
                >
                  {{ 'inviting.action' | transloco }}
                </button>
              </rt-empty-state>
            } @else {
              <rt-empty-state
                inboxEmpty
                data-testid="inbox.empty"
                icon="feather"
                [heading]="'inbox.noNotesTitle' | transloco"
                [text]="'inbox.noNotesText' | transloco"
              />
            }
          </app-inbox-rows>
        </section>
      </rt-stack>
      <app-erase-sheet
        [asking]="asking()"
        (kept)="kept($event.isUnsure)"
        (erased)="erased($event.isGone)"
        (shut)="shut()"
      />
      <app-invite-sheet [(open)]="inviting" />
    } @else {
      <rt-loading-state [label]="'tree.loading' | transloco" />
    }
  `,
})
export default class InboxPage {
  private readonly store = inject(TreeStore)
  private readonly gate = inject(TreeGate)
  private readonly inbox = inject(KeeperInbox)
  private readonly news = inject(NewNotes)
  private readonly unfinished = inject(UnfinishedWork)
  private readonly texts = inject(PhraseTexts)
  private readonly router = inject(Router)
  private readonly destroyed = inject(DestroyRef)
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel')
  private readonly cardList = viewChild(InboxCards)
  private readonly takeFocus = focusOnceDrawn(() => this.panel()?.nativeElement)

  /** From the query of the address. */
  readonly list = input<string>()

  protected readonly shown = computed(() => inboxList(this.list()))
  protected readonly isKeeper = computed(() => {
    const slug = this.store.slug()
    return slug !== null && this.gate.keeperOf() === slug
  })
  protected readonly you = computed(() => `${treePath(this.store.slug() ?? '')}/${YOU_PATH}`)

  private readonly entries = new PagedRows<VisitorRecord>(
    async (page) => {
      const read = await this.inbox.visitors(this.slug(), page)
      if (read.kind !== 'visitors') return read
      return { kind: 'rows', rows: read.visitors, perPage: read.perPage, total: read.total }
    },
    () => this.shut()
  )
  private readonly notes = new PagedRows<FeedbackEntry>(
    async (page) => {
      const read = await this.inbox.notes(this.slug(), page)
      if (read.kind !== 'notes') return read
      return { kind: 'rows', rows: read.feedback, perPage: read.perPage, total: read.total }
    },
    () => this.shut()
  )
  private readonly entryCards = entryCards(this.entries.rows)
  private readonly noteCards = noteCards(this.notes.rows)
  protected readonly rows = computed(() => this.rowsOf(this.shown()))
  protected readonly cards = computed(() =>
    this.shown() === 'entries' ? this.entryCards() : this.noteCards()
  )

  protected readonly tabs = computed(() => {
    const news = newsWords(this.news.count(), this.texts.language())
    return INBOX_LISTS.map((value) => ({
      value,
      label:
        value === 'notes' && news !== null
          ? this.texts.key('inbox.notesNew', { news: news.phrase })
          : this.texts.key(`inbox.${value}`),
    }))
  })

  protected readonly inviting = signal(false)
  protected readonly asking = signal<ToErase | null>(null)
  protected readonly work = signal<CardWork | null>(null)
  /** What was done last, until something else is. */
  private readonly told = signal<{ key: string; id?: number } | null>(null)
  /** With the name that the tree gives by then: the first press may come before it. */
  protected readonly said = computed(() => {
    const told = this.told()
    if (told === null) return ''
    const card = this.cards().find(({ id }) => id === told.id)
    return this.texts.key(told.key, card === undefined ? {} : { name: card.heading })
  })

  constructor() {
    effect(() => {
      const shown = this.shown()
      if (!this.isKeeper()) return
      untracked(() => {
        this.saidNothing()
        void this.rowsOf(shown).refresh()
      })
    })
    effect(() => {
      // Where the address leads for whoever does not keep the tree.
      if (this.gate.knowsKeeper() && !this.isKeeper()) {
        untracked(() => void this.router.navigateByUrl('/', { replaceUrl: true }))
      }
    })
    onComeBack(() => {
      if (this.isKeeper() && this.work()?.kind !== 'saving') void this.rows().refresh()
    })
  }

  protected show(list: InboxList): void {
    void this.router.navigate([], {
      queryParams: list === 'notes' ? NOTES_QUERY : {},
      replaceUrl: true,
    })
  }

  protected async more(): Promise<void> {
    const first = await this.rows().more()
    if (first !== undefined) this.cardList()?.focusOn(first.id)
  }

  protected async again(): Promise<void> {
    await this.rows().refresh()
    this.takeFocus()
  }

  protected async mark({ id, state }: { id: number; state: FeedbackState }): Promise<void> {
    const note = this.notes.rows().find((one) => one.id === id)
    if (note === undefined || this.work()?.kind === 'saving') return
    this.saidNothing()
    this.work.set({ id, state, kind: 'saving' })
    const marked = await this.inbox.mark(this.slug(), note, state).finally(this.unfinished.begin())
    if (this.destroyed.destroyed) return
    this.work.set(null)
    switch (marked.kind) {
      case 'marked':
        this.notes.replace(marked.note)
        this.told.set({ key: `inbox.marked.${state}`, id })
        this.cardList()?.focusOn(id)
        return
      case 'gone':
        this.isGone(id)
        return
      case 'locked':
      case 'keeperOnly':
        this.shut()
        return
      default:
        this.work.set({ id, state, kind: marked.kind === 'offline' ? 'offline' : 'failed' })
    }
  }

  protected askToErase({ id, called }: InboxCard): void {
    this.saidNothing()
    const kind = this.shown() === 'notes' ? 'note' : 'entry'
    const note = this.notes.rows().find((one) => one.id === id)
    this.asking.set({
      ...{ kind, id, name: called },
      erase: () =>
        kind === 'note' && note !== undefined
          ? this.inbox.eraseNote(this.slug(), note)
          : this.inbox.eraseVisitor(this.slug(), id),
    })
  }

  /** Closed without an answer that says it was erased: only the list knows, read again. */
  protected async kept(isUnsure: boolean): Promise<void> {
    const asking = this.asking()
    this.asking.set(null)
    if (!isUnsure || asking === null) return
    const rows = this.rows()
    await rows.refresh()
    this.news.recount()
    if (rows.problem() === null && !rows.has(asking.id)) {
      this.told.set({ key: 'inbox.erase.done' })
      this.takeFocus()
    }
  }

  protected async erased(isGone: boolean): Promise<void> {
    const asking = this.asking()
    this.asking.set(null)
    if (asking === null) return
    if (isGone) {
      this.isGone(asking.id)
      return
    }
    this.told.set({ key: 'inbox.erase.done' })
    await this.withoutRow(asking.id)
  }

  /** The gate asks the server who this is now, and shows what that is. */
  protected shut(): void {
    this.asking.set(null)
    void this.gate.open(this.slug())
  }

  private isGone(id: number): void {
    this.told.set({ key: 'inbox.gone' })
    this.news.recount()
    void this.withoutRow(id)
  }

  /** The next page has a row for the place that is free now. */
  private async withoutRow(id: number): Promise<void> {
    const rows = this.rows()
    rows.drop(id)
    await rows.refresh()
    this.takeFocus()
  }

  private rowsOf(list: InboxList): PagedRows<VisitorRecord> | PagedRows<FeedbackEntry> {
    return list === 'entries' ? this.entries : this.notes
  }

  private slug(): string {
    return this.store.slug() ?? ''
  }

  private saidNothing(): void {
    this.told.set(null)
    if (this.work()?.kind !== 'saving') this.work.set(null)
  }
}
