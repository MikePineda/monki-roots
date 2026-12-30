import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import type { IconName } from '../../shared/ui/icon/icon-names'
import { RtMessageComponent } from '../../shared/ui/message/message.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtSplitComponent } from '../../shared/ui/split/split.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { FamilyAlbumOfViewer } from '../album/family_album'
import { oneSideNote } from '../people/one_side_note'
import { personFaces } from '../people/person_faces'
import { viewerWords } from '../people/viewer_words'
import { TreeTour } from '../tour/tree_tour'
import { EntryVisit, type Outcome } from './entry_visit'
import { QuestionHead } from './question_head'

const OUTCOMES: Record<Outcome, { key: string; icon: IconName }> = {
  sending: { key: 'sending', icon: 'hourglass' },
  sent: { key: 'sent', icon: 'check' },
  offline: { key: 'offline', icon: 'circle-alert' },
  waiting: { key: 'waiting', icon: 'hourglass' },
  invalid: { key: 'refused', icon: 'circle-alert' },
  refused: { key: 'refused', icon: 'circle-alert' },
  // The tree closes, and another screen says so.
  locked: { key: 'refused', icon: 'circle-alert' },
}

/**
 * How the tree sees them now, and whether whoever keeps it knows already. The answer was
 * given before this screen: nothing here waits for a connection.
 */
@Component({
  selector: 'app-result-screen',
  imports: [
    FamilyAlbumOfViewer,
    QuestionHead,
    RtButtonComponent,
    RtCardComponent,
    RtMessageComponent,
    RtNoteComponent,
    RtSplitComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-split kind="halves" data-testid="entry.result">
      <rt-stack gap="md">
        <app-question-head [heading]="title()" />
        <p rtText="body" data-testid="entry.result.drawn">{{ drawn() }}</p>
        @if (ending?.kind === 'other' && note) {
          <rt-message
            data-testid="entry.result.words"
            [level]="2"
            [heading]="saidHeading()"
            [typed]="note"
          />
        }
        @if (oneSide(); as oneSide) {
          <rt-note icon="users" data-testid="entry.result.oneSide" [text]="oneSide.text" />
        }
        <div role="status" data-testid="entry.result.outcome">
          <rt-note
            tone="plain"
            [icon]="outcome().icon"
            [text]="'entry.result.' + outcome().key | transloco"
          />
        </div>
      </rt-stack>
      <rt-stack rtSplitSide gap="md">
        @if (isPlaced) {
          <rt-card data-testid="entry.result.album">
            <app-family-album [linked]="false" />
          </rt-card>
        }
        <!-- Offered once on a device: whoever comes back to correct their answer just goes in. -->
        @if (tour.isNew()) {
          <button
            rt-button
            type="button"
            variant="primary"
            data-testid="entry.result.tour"
            (click)="enter(true)"
          >
            {{ 'tour.offer.see' | transloco }}
          </button>
        }
        <button
          rt-button
          type="button"
          [variant]="tour.isNew() ? 'quiet' : 'primary'"
          data-testid="entry.result.enter"
          (click)="enter(false)"
        >
          {{ (tour.isNew() ? 'entry.result.withoutTour' : 'entry.result.enter') | transloco }}
        </button>
        @if (visit.notOpened()) {
          <div role="alert" data-testid="entry.result.notOpened">
            <rt-note icon="circle-alert" [text]="'entry.result.notOpened' | transloco" />
          </div>
        }
        <button
          rt-button
          type="button"
          data-testid="entry.result.correct"
          (click)="visit.go('name')"
        >
          {{ 'entry.result.correct' | transloco }}
        </button>
      </rt-stack>
    </rt-split>
  `,
})
export class ResultScreen {
  protected readonly visit = inject(EntryVisit)
  protected readonly tour = inject(TreeTour)
  private readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)
  private readonly faces = personFaces()
  private readonly words = viewerWords()
  private readonly names = lastValue(this.store.viewerNames())
  protected readonly oneSide = oneSideNote()

  /** Read once: correcting it leads to another question, and back to a screen drawn anew. */
  protected readonly ending = this.visit.ended()
  /** They have a place in the drawing: their own, or under whom they descend from. */
  protected readonly isPlaced = this.ending?.kind === 'person' || this.ending?.kind === 'descendant'
  protected readonly note = this.ending?.kind === 'other' ? this.ending.note : null

  private readonly about = this.store.persons(() =>
    this.ending?.kind === 'other' && this.ending.personId !== null
      ? [this.ending.personId]
      : undefined
  )

  private readonly hasChosen = this.ending?.kind === 'other' && this.ending.personId !== null
  private readonly chosen = computed(() =>
    this.about.hasValue() ? this.about.value().at(0) : undefined
  )

  protected readonly title = computed(() => {
    // By name only as the tree has it: the order of what they typed is theirs, not known.
    const known = this.ending?.kind === 'person' ? this.words()?.givenName : ''
    const name = known?.split(/\s+/)[0]
    if (name) return this.texts.key('entry.result.seenNamed', { name })
    return this.texts.key(this.isPlaced ? 'entry.result.seen' : 'entry.result.ready')
  })
  protected readonly drawn = computed(() => {
    if (this.ending?.kind === 'person') return this.texts.key('entry.result.person')
    if (this.ending?.kind === 'descendant') return this.texts.key('entry.result.descendant')
    const names = this.names()
    const chosen = this.chosen()
    // Until both are known: which sentence is true depends on who they are.
    if (names === undefined || (this.hasChosen && chosen === undefined)) return ''
    const root = this.faces.nameOf(names.root)
    if (chosen === undefined) return this.texts.key('entry.result.other', { name: root })
    const name = chosen.name.trim()
    const say = (key: string) =>
      this.texts.key(`entry.result.${key}${name === '' ? 'Hidden' : ''}`, { name, root })
    return say(this.store.viewer() === chosen.id ? 'fromChosen' : 'withoutParents')
  })
  protected readonly saidHeading = computed(() => {
    const person = this.chosen()
    return person === undefined
      ? this.texts.key('entry.result.said')
      : this.texts.key('entry.result.saidOf', { name: this.faces.nameOf(person) })
  })
  protected readonly outcome = computed(() => OUTCOMES[this.visit.outcome()])

  /** Only a tree that opened counts as an answer to the tour. */
  protected async enter(withTour: boolean): Promise<void> {
    if (!(await this.visit.enterTree(this.store.slug() ?? ''))) return
    if (withTour) await this.tour.start({ instead: true })
    else this.tour.decline()
  }
}
