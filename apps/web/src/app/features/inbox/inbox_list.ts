import { NgTemplateOutlet } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  input,
  output,
  signal,
  viewChildren,
} from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import type { FeedbackState } from '@monkiroots/shared'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import type { MessageLine } from '../../shared/ui/message/message-line'
import { RtMessageRowComponent } from '../../shared/ui/message/message-row.component'
import { RtMessageComponent } from '../../shared/ui/message/message.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPersonRowComponent } from '../../shared/ui/person-row/person-row.component'
import { RtSizedComponent } from '../../shared/ui/sized/sized.component'
import { RtSplitComponent } from '../../shared/ui/split/split.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import type { CardWork, InboxCard } from './inbox_card'

/**
 * The cards of either list. A phone reads them one under the other, each with what can be
 * done; a desktop has them as rows, and the chosen one whole beside them. Whoever presses
 * something that goes away with it finds the focus on the card it was of (`focusOn`).
 */
@Component({
  selector: 'app-inbox-list',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    RtButtonComponent,
    RtCardComponent,
    RtListComponent,
    RtMessageComponent,
    RtMessageRowComponent,
    RtNoteComponent,
    RtPersonRowComponent,
    RtSizedComponent,
    RtSplitComponent,
    RtStackComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-sized>
      <ng-template #phone>
        <rt-stack gap="md">
          @for (card of cards(); track card.id) {
            <section
              #place
              tabindex="-1"
              data-testid="inbox.card"
              [attr.data-card]="card.id"
              [attr.aria-label]="card.heading"
            >
              <ng-container [ngTemplateOutlet]="whole" [ngTemplateOutletContext]="{ card }" />
            </section>
          }
        </rt-stack>
      </ng-template>
      <ng-template #desktop>
        <rt-split kind="column">
          <rt-card padding="flush">
            <ul rt-list data-testid="inbox.rows">
              @for (card of cards(); track card.id) {
                <li>
                  <button
                    rt-message-row
                    type="button"
                    data-testid="inbox.row"
                    [face]="card.face"
                    [icon]="card.icon"
                    [heading]="card.heading"
                    [label]="card.isTypedHeading ? card.label : null"
                    [words]="card.typed ?? card.words ?? ''"
                    [isTyped]="card.typed !== null"
                    [when]="card.when"
                    [state]="card.state"
                    [selected]="card.id === shown()?.id"
                    (click)="focusOn(card.id)"
                  ></button>
                </li>
              }
            </ul>
          </rt-card>
          @if (shown(); as card) {
            <section
              #place
              rtSplitSide
              tabindex="-1"
              data-testid="inbox.card"
              [attr.data-card]="card.id"
              [attr.aria-label]="card.heading"
            >
              <ng-container
                [ngTemplateOutlet]="whole"
                [ngTemplateOutletContext]="{ card, wide: true }"
              />
            </section>
          }
        </rt-split>
      </ng-template>
    </rt-sized>

    <ng-template #whole let-given="card" let-wide="wide">
      @let card = asCard(given);
      <rt-message
        [wide]="wide === true"
        [face]="card.face"
        [icon]="wide || card.link === null ? card.icon : undefined"
        [label]="wide || card.isTypedHeading ? card.label : null"
        [heading]="card.heading"
        [level]="2"
        [link]="card.link"
        [state]="card.state"
        [words]="card.words"
        [typed]="card.typed"
        [lines]="linesOf(card)"
      >
        @if (card.people.length > 0) {
          <ul rtMessageMore rt-list>
            @for (person of card.people; track person.id) {
              <li>
                <a
                  rt-person-row
                  data-testid="inbox.person"
                  [routerLink]="person.path"
                  [name]="person.name"
                  [face]="person.face"
                ></a>
              </li>
            }
          </ul>
        }
        @for (state of card.marks; track state) {
          <button
            rt-button
            type="button"
            [attr.data-testid]="'inbox.mark.' + state"
            [attr.aria-label]="
              (wide ? 'inbox.act.markOf.' + state : 'inbox.act.' + state + 'Of')
                | transloco: { name: card.heading }
            "
            [variant]="wide ? (state === 'done' ? 'primary' : 'quiet') : 'text'"
            [loading]="isSaving(card, state)"
            [loadingLabel]="'inbox.act.saving' | transloco"
            (click)="mark.emit({ id: card.id, state })"
          >
            {{ (wide ? 'inbox.act.mark.' : 'inbox.act.') + state | transloco }}
          </button>
        }
        <button
          rt-button
          type="button"
          variant="text"
          aria-haspopup="dialog"
          data-testid="inbox.erase"
          [attr.aria-label]="'inbox.act.eraseOf' | transloco: { name: card.heading }"
          (click)="erase.emit(card)"
        >
          {{ 'inbox.act.erase' | transloco }}
        </button>
      </rt-message>
      <div aria-live="polite">
        @if (problemOf(card); as problem) {
          <rt-note
            icon="circle-alert"
            data-testid="inbox.problem"
            [text]="'inbox.problem.' + problem | transloco"
          />
        }
      </div>
    </ng-template>
  `,
})
export class InboxList {
  private readonly places = viewChildren<ElementRef<HTMLElement>>('place')

  readonly cards = input.required<readonly InboxCard[]>()
  /** The last change of a note, while it is on its way and when it did not arrive. */
  readonly work = input<CardWork | null>(null)
  readonly mark = output<{ id: number; state: FeedbackState }>()
  readonly erase = output<InboxCard>()

  /** Of a desktop. */
  private readonly chosen = signal<number | null>(null)
  protected readonly shown = computed(
    () => this.cards().find(({ id }) => id === this.chosen()) ?? this.cards().at(0)
  )
  /** The card that is to have the focus once it is there. */
  private readonly awaited = signal<number | null>(null)

  constructor() {
    afterRenderEffect(() => {
      const id = this.awaited()
      if (id === null) return
      const place = this.places().find(
        ({ nativeElement }) => nativeElement.dataset['card'] === String(id)
      )
      if (place === undefined) return
      place.nativeElement.focus()
      this.awaited.set(null)
    })
  }

  /** Shows a card and gives it the focus, which a screen reader reads it with. */
  focusOn(id: number): void {
    this.chosen.set(id)
    this.awaited.set(id)
  }

  /** What a template is given has no type of its own. */
  protected asCard(given: InboxCard): InboxCard {
    return given
  }

  protected linesOf(card: InboxCard): MessageLine[] {
    return [...card.lines, card.when]
  }

  protected isSaving(card: InboxCard, state: FeedbackState): boolean {
    const work = this.work()
    return work?.kind === 'saving' && work.id === card.id && work.state === state
  }

  protected problemOf(card: InboxCard): 'offline' | 'failed' | null {
    const work = this.work()
    return work === null || work.id !== card.id || work.kind === 'saving' ? null : work.kind
  }
}
