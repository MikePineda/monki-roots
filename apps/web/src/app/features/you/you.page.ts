import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core'
import { Router, RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
import { NewNotes } from '../../core/visitor/new_notes'
import { DESTINATIONS, destinationPath } from '../../domain/address/destination'
import { INBOX_PATH, INVITATIONS_PATH, treePath, WHO_PATH } from '../../domain/address/tree_path'
import { NOTES_QUERY } from '../../domain/inbox/inbox_list'
import { entryStepPath } from '../../domain/entry/entry_step'
import { newsWords } from '../../domain/inbox/news_words'
import { NoteRow } from '../../layouts/feedback/note_row'
import { InviteSheet } from '../../layouts/inviting/invite_sheet'
import { PreferencesComponent } from '../../layouts/preferences/preferences'
import { viewerWords } from '../../layouts/people/viewer_words'
import { TourRow } from '../../layouts/tour/tour_row'
import { AssistantSection } from '../../layouts/tree/assistant_section'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtColumnsComponent } from '../../shared/ui/columns/columns.component'
import { RtDialogComponent } from '../../shared/ui/dialog/dialog.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtMessageComponent } from '../../shared/ui/message/message.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtOptionGroupComponent } from '../../shared/ui/option/option-group.component'
import { RtOptionComponent } from '../../shared/ui/option/option.component'
import { RtPageHeadComponent } from '../../shared/ui/page-head/page-head.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { RtWhoComponent } from '../../shared/ui/who/who.component'
import { CloseTree } from './close_tree'
import { ToldAnswerSource } from './told_answer'

/**
 * "Tú y este árbol": who looks and the way to change it, how the app looks, inviting, help, what is
 * advanced, and what each of the five destinations holds. Three columns of groups on a
 * desktop, one on a phone.
 */
@Component({
  selector: 'app-you-page',
  imports: [
    AssistantSection,
    CloseTree,
    InviteSheet,
    NoteRow,
    PreferencesComponent,
    RouterLink,
    RtButtonComponent,
    RtCardComponent,
    RtColumnsComponent,
    RtDialogComponent,
    RtListComponent,
    RtListRowComponent,
    RtMessageComponent,
    RtNoteComponent,
    RtOptionComponent,
    RtOptionGroupComponent,
    RtPageHeadComponent,
    RtStackComponent,
    RtTextDirective,
    RtWhoComponent,
    TourRow,
    TranslocoPipe,
  ],
  providers: [PhraseTexts, ToldAnswerSource],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="lg">
      <rt-page-head [heading]="'you.title' | transloco" />
      <rt-columns [count]="3">
        <rt-stack gap="md">
          <rt-card data-testid="you.who" [label]="'you.who.heading' | transloco">
            @if (who(); as who) {
              <rt-stack gap="md">
                <rt-who
                  [face]="who.face"
                  [icon]="who.icon"
                  [label]="who.label"
                  [name]="who.name"
                  [detail]="who.detail"
                  [action]="who.action"
                  [opens]="gate.isGuest() ? 'page' : 'dialog'"
                  (act)="change()"
                />
                @if (told(); as told) {
                  @if (told.name || told.note) {
                    <rt-message
                      data-testid="you.told"
                      [heading]="'you.who.told' | transloco"
                      [typed]="told.name ?? told.note"
                      [lines]="told.name && told.note ? [{ typed: told.note }] : []"
                    />
                  }
                  <rt-note
                    tone="plain"
                    data-testid="you.toldState"
                    [icon]="told.hasArrived ? 'check' : 'hourglass'"
                    [text]="
                      (told.hasArrived ? 'you.who.toldArrived' : 'you.who.toldWaits') | transloco
                    "
                  />
                }
              </rt-stack>
            }
          </rt-card>
        </rt-stack>
        <rt-stack gap="md">
          <rt-card data-testid="you.look" [label]="'you.look.heading' | transloco">
            <app-preferences scope="you" [listed]="true" />
          </rt-card>
          <rt-card data-testid="you.help" padding="rows" [label]="'you.help.heading' | transloco">
            <ul rt-list>
              @if (gate.isKeeper()) {
                <li>
                  <a
                    rt-list-row
                    icon="message-circle"
                    data-testid="you.inbox"
                    [routerLink]="links().inbox"
                    [queryParams]="news() ? toNotes : {}"
                    [heading]="'inbox.title' | transloco"
                    [detail]="'inbox.detail' | transloco"
                    [pill]="news()"
                  ></a>
                </li>
              }
              <li>
                <button
                  rt-list-row
                  type="button"
                  icon="user-plus"
                  aria-haspopup="dialog"
                  data-testid="you.invite"
                  [heading]="'inviting.action' | transloco"
                  [detail]="'inviting.actionDetail' | transloco"
                  (click)="inviting.set(true)"
                ></button>
              </li>
              <li>
                <a
                  rt-list-row
                  icon="link"
                  data-testid="you.invitations"
                  [routerLink]="links().invitations"
                  [heading]="'inviting.listAction' | transloco"
                  [detail]="'inviting.listActionDetail' | transloco"
                ></a>
              </li>
              <li><app-tour-row /></li>
              <li>
                <button
                  rt-list-row
                  type="button"
                  icon="circle-help"
                  data-testid="you.pages"
                  [heading]="'you.help.pages' | transloco"
                  (click)="showPages()"
                ></button>
              </li>
              <!-- The keeper has the inbox itself, where the notes about the tree arrive. -->
              @if (!gate.isKeeper()) {
                <li><app-note-row /></li>
              }
            </ul>
          </rt-card>
        </rt-stack>
        <rt-card data-testid="you.advanced" [label]="'you.advanced.heading' | transloco">
          <rt-stack gap="lg">
            @if (gate.connectorUrl(); as address) {
              <app-assistant-section [address]="address" />
            }
            <app-close-tree />
          </rt-stack>
        </rt-card>
      </rt-columns>
      <rt-stack gap="sm">
        <h2 #pages rtText="title" tabindex="-1" data-testid="you.pagesHeading">
          {{ 'you.pages.heading' | transloco }}
        </h2>
        <ul rt-columns [count]="3" gap="cards">
          @for (place of places(); track place.id) {
            <li>
              <rt-card [label]="place.label" [level]="3">
                <rt-stack gap="sm">
                  <p rtText="body">{{ place.text }}</p>
                  <rt-stack direction="row">
                    <a
                      rt-button
                      variant="text"
                      [routerLink]="place.path"
                      [attr.data-testid]="'you.go.' + place.id"
                    >
                      {{ 'you.pages.go' | transloco: { name: place.label } }}
                    </a>
                  </rt-stack>
                </rt-stack>
              </rt-card>
            </li>
          }
        </ul>
      </rt-stack>
    </rt-stack>
    <app-invite-sheet [(open)]="inviting" />
    <rt-dialog
      data-testid="you.sheet"
      [heading]="'you.who.sheet.title' | transloco"
      [closeLabel]="'you.who.sheet.close' | transloco"
      [closeKeyLabel]="'you.who.sheet.closeKey' | transloco"
      [(open)]="changing"
    >
      <rt-stack gap="md">
        @if (who(); as who) {
          <rt-option-group [label]="'you.who.sheet.options' | transloco">
            <button
              rt-option
              type="button"
              data-testid="you.sheet.present"
              [face]="who.face ?? undefined"
              [icon]="who.face ? undefined : who.icon"
              [heading]="who.answer"
              [detail]="'you.who.sheet.presentDetail' | transloco"
              [selected]="true"
              (click)="changing.set(false)"
            ></button>
            <button
              rt-option
              type="button"
              icon="search"
              data-testid="you.sheet.again"
              [heading]="'you.who.sheet.again' | transloco"
              [detail]="'you.who.sheet.againDetail' | transloco"
              [selected]="false"
              (click)="chooseAgain()"
            ></button>
            @if (who.kind !== 'watching') {
              <button
                rt-option
                type="button"
                icon="eye"
                data-testid="you.sheet.watch"
                [heading]="'you.who.sheet.watch' | transloco"
                [detail]="who.watchDetail"
                [selected]="false"
                (click)="onlyLook()"
              ></button>
            }
          </rt-option-group>
        }
        <rt-note icon="lock" tone="plain" [text]="'you.who.sheet.note' | transloco" />
      </rt-stack>
    </rt-dialog>
  `,
})
export default class YouPage {
  protected readonly gate = inject(TreeGate)
  private readonly store = inject(TreeStore)
  private readonly router = inject(Router)
  private readonly texts = inject(PhraseTexts)
  private readonly words = viewerWords()
  private readonly newNotes = inject(NewNotes)
  private readonly rootNames = this.store.viewerNames()
  private readonly pages = viewChild.required<ElementRef<HTMLElement>>('pages')

  /** What a guest said about themselves; whoever keeps the tree said it to nobody. */
  protected readonly told = inject(ToldAnswerSource).told

  protected readonly changing = signal(false)
  protected readonly inviting = signal(false)

  protected readonly links = computed(() => {
    const tree = treePath(this.store.slug() ?? '')
    return {
      ...{ tree, who: `${tree}/${WHO_PATH}` },
      correct: entryStepPath(this.store.slug() ?? '', 'side'),
      ...{ inbox: `${tree}/${INBOX_PATH}`, invitations: `${tree}/${INVITATIONS_PATH}` },
    }
  })

  /** "3 nuevos", which only the keeper has: the row leads to them then. */
  protected readonly news = computed(() => {
    const words = newsWords(this.newNotes.count(), this.texts.language())
    return words === null ? undefined : this.texts.say(words.phrase)
  })
  protected readonly toNotes = NOTES_QUERY

  /** Who looks, as the card and the sheet say it. `null` until the tree has answered. */
  protected readonly who = computed(() => {
    const words = this.words()
    if (words === null) return null
    const say = (key: string, params = {}) => this.texts.key(key, params)
    const { kind, face, name, steps } = words
    const rootName = this.rootNames.hasValue() ? this.rootNames.value().root.name.trim() : ''
    const watchDetail = rootName
      ? say('you.who.sheet.watchDetail', { name: rootName })
      : say('you.who.sheet.watchDetailHidden')
    // Their answer goes to whoever keeps the tree: another one corrects it.
    const isGuest = this.gate.isGuest()
    const change = say(isGuest ? 'you.who.correct' : 'you.who.change')
    switch (kind) {
      case 'you':
        return {
          ...{ kind, face, icon: 'user' as const, label: say('topLine.youAre'), name },
          ...{ detail: say('you.who.fromYou'), action: change, answer: name, watchDetail },
        }
      case 'outside':
        return {
          ...{ kind, face, icon: 'user' as const, label: say('topLine.youAre'), name },
          detail: say(`you.who.outside.${steps ?? 1}`),
          ...{ action: change, answer: name, watchDetail },
        }
      case 'looking':
        return {
          ...{ kind, face, icon: 'user' as const, label: say('topLine.seeingAs'), name },
          // Whoever looks as another person goes back to themself first: then they can change.
          ...{ detail: say('you.who.looking'), action: say('topLine.back') },
          ...{ answer: name, watchDetail },
        }
      case 'watching':
        if (isGuest) {
          return {
            ...{ kind, face, icon: 'user' as const, label: say('topLine.drawnFrom'), name },
            ...{ detail: say('you.who.unplaced'), action: change, answer: name, watchDetail },
          }
        }
        return {
          ...{ kind, face, icon: 'eye' as const, label: say('topLine.watchingFrom'), name },
          ...{ detail: say('you.who.watching'), action: change },
          ...{ answer: say('you.who.sheet.watch'), watchDetail },
        }
    }
  })

  /** What each destination holds, with the way there. */
  protected readonly places = computed(() =>
    DESTINATIONS.map((id) => {
      const path = destinationPath(id)
      return {
        id,
        label: this.texts.key(`nav.${id}`),
        text: this.texts.key(`you.pages.${id}`),
        path: path === '' ? this.links().tree : `${this.links().tree}/${path}`,
      }
    })
  )

  protected change(): void {
    if (this.store.whoLooks() === 'looking') this.store.lookAsYourself()
    else if (this.gate.isGuest()) void this.router.navigateByUrl(this.links().correct)
    else this.changing.set(true)
  }

  protected chooseAgain(): void {
    this.changing.set(false)
    void this.router.navigateByUrl(this.links().who)
  }

  protected onlyLook(): void {
    this.changing.set(false)
    this.store.chooseNobody()
  }

  /** The heading takes the focus, and the page goes to it clear of the top line. */
  protected showPages(): void {
    this.pages().nativeElement.focus()
  }
}
