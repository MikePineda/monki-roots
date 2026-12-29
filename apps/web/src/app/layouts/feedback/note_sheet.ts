import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { FEEDBACK_TEXT_MAX, personsOfVisitor, type FeedbackNote } from '@monkiroots/shared'
import { UnfinishedWork } from '../../core/app_update/unfinished_work'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
import { FeedbackNotes } from '../../core/visitor/feedback_notes'
import { VisitorAnswers } from '../../core/visitor/visitor_answers'
import { isolatedText } from '../../domain/inbox/isolated_text'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { noteLength } from '../../domain/visitor/note_length'
import { noteToSend } from '../../domain/visitor/note_to_send'
import type { Refusal } from '../../domain/visitor/refusal'
import { refusedNotePhrase } from '../../domain/visitor/refused_note_phrase'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtDialogComponent } from '../../shared/ui/dialog/dialog.component'
import { RtMessageComponent } from '../../shared/ui/message/message.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextAreaComponent } from '../../shared/ui/text-area/text-area.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { personFaces } from '../people/person_faces'
import type { NoteAbout } from './note_about'

type Step =
  | { kind: 'writing' }
  | { kind: 'sending' }
  | { kind: 'refused'; refusal: Refusal }
  | { kind: 'sent'; text: string }

/**
 * "¿Algo no cuadra?": one field and one button, about a person or about the tree. Whoever
 * opens it owns `open`. It says who reads the note, and asks nobody for their name: the
 * server knows who this session said it is.
 *
 * What was typed is lost only when its writer erases it. A note that was refused stays in
 * the field; one that was left half written is kept in the memory of the tab, one for each
 * tree (`FeedbackNotes.unsent`), and is what the next sheet opens with, whatever that one is
 * about. One that is on its way is kept by `FeedbackNotes` alone, and only if it is refused.
 * Nothing is sent by itself. Once the tree is closed here nothing is kept.
 */
@Component({
  selector: 'app-note-sheet',
  imports: [
    RtButtonComponent,
    RtDialogComponent,
    RtMessageComponent,
    RtNoteComponent,
    RtStackComponent,
    RtTextAreaComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-dialog
      data-testid="note"
      [heading]="heading()"
      [lead]="lead()"
      [closeLabel]="'more.dismiss' | transloco"
      [closeKeyLabel]="'more.dismissKey' | transloco"
      [busy]="isSending()"
      [(open)]="open"
    >
      @if (sent(); as sent) {
        <!-- Takes the focus of the button that sent it, which is gone. -->
        <section #thanks tabindex="-1" data-testid="note.sent" [attr.aria-label]="heading()">
          <rt-stack gap="md">
            <p rtText="body">
              {{ (gate.isKeeper() ? 'note.arrivedKeeper' : 'note.arrived') | transloco }}
            </p>
            <rt-message [heading]="'note.sent' | transloco" [typed]="sent.text" />
            <button rt-button type="button" data-testid="note.close" (click)="open.set(false)">
              {{ 'more.dismiss' | transloco }}
            </button>
          </rt-stack>
        </section>
      } @else {
        <rt-stack gap="md">
          @if (isAnother() && !isInDoubt()) {
            <rt-note data-testid="note.unfinished" [text]="'note.unfinished' | transloco" />
          }
          <rt-text-area
            data-testid="note.text"
            [label]="'note.label' | transloco"
            [hint]="reader() | transloco"
            [count]="count()"
            [error]="tooLong()"
            [fixed]="isSending()"
            [(value)]="text"
          />
          <div aria-live="polite">
            @if (refused(); as refused) {
              <rt-note icon="circle-alert" data-testid="note.refused" [text]="refused" />
            }
          </div>
          <rt-stack gap="sm">
            <button
              rt-button
              type="button"
              variant="primary"
              data-testid="note.send"
              [disabled]="!canBeSent()"
              [loading]="isSending()"
              [loadingLabel]="'note.sending' | transloco"
              (click)="send()"
            >
              {{ (refused() ? 'note.again' : 'note.send') | transloco }}
            </button>
            @if (isAnother()) {
              <button
                rt-button
                type="button"
                variant="text"
                data-testid="note.discard"
                [loading]="isSending()"
                (click)="discard()"
              >
                {{ 'note.discard' | transloco }}
              </button>
            }
          </rt-stack>
          @if (legend(); as year) {
            <rt-note
              icon="scroll-text"
              tone="plain"
              data-testid="note.legend"
              [text]="'note.legend' | transloco: { year }"
            />
          }
        </rt-stack>
      }
    </rt-dialog>
  `,
})
export class NoteSheet {
  protected readonly gate = inject(TreeGate)
  private readonly store = inject(TreeStore)
  private readonly notes = inject(FeedbackNotes)
  private readonly answers = inject(VisitorAnswers)
  private readonly work = inject(UnfinishedWork)
  private readonly texts = inject(PhraseTexts)
  private readonly destroyed = inject(DestroyRef)
  private readonly faces = personFaces()
  private readonly thanks = viewChild<ElementRef<HTMLElement>>('thanks')
  private readonly area = viewChild(RtTextAreaComponent)

  /** `null` for the tree in general. */
  readonly about = input<NoteAbout | null>(null)
  readonly open = model(false)

  protected readonly step = signal<Step>({ kind: 'writing' })
  protected readonly text = signal('')
  /** What the field writes about: what the page offers, or what an unsent note was about. */
  private readonly subject = signal<Omit<FeedbackNote, 'text'>>({ personId: null, page: null })
  /** The name this session gave, once the server said it. */
  private readonly ownName = signal<string | null>(null)
  /** The server said that this session gave none, and that it named nobody of the tree. */
  private readonly isNameless = signal(false)
  /** The tree the open sheet belongs to, and how many times it had been closed by then. */
  private begun: { slug: string; closed: number } | null = null

  protected readonly isSending = computed(() => this.step().kind === 'sending')
  protected readonly sent = computed(() => {
    const step = this.step()
    return step.kind === 'sent' ? step : null
  })
  /** A note about something else was left unsent: it comes first. */
  protected readonly isAnother = computed(
    () => this.subject().personId !== (this.about()?.id ?? null)
  )

  /** The unsent note may have arrived already: it is not called unfinished. */
  protected readonly isInDoubt = computed(() => {
    const slug = this.store.slug()
    return slug !== null && this.notes.mayHaveArrived(slug)
  })

  private readonly others = this.store.persons(() => {
    const { personId } = this.subject()
    return this.isAnother() && personId !== null ? [personId] : undefined
  })

  protected readonly heading = computed(() => {
    if (this.sent() === null) return this.texts.key('note.action')
    const name = this.ownName()?.split(/\s+/)[0]
    return name
      ? this.texts.key('note.thanksNamed', { name: isolatedText(name) })
      : this.texts.key('note.thanks')
  })

  protected readonly lead = computed(() => {
    if (this.sent() !== null) return undefined
    if (this.subject().personId === null) return this.texts.key('note.aboutTree')
    const other = this.others.hasValue() ? this.others.value().at(0) : undefined
    const name = this.isAnother() ? other && this.faces.nameOf(other) : this.about()?.name
    return name && this.texts.key('note.about', { name })
  })

  protected readonly reader = computed(() => {
    if (this.gate.isKeeper()) return 'note.readerKeeper'
    if (this.isNameless()) return 'note.readerNameless'
    return this.ownName() === null ? 'note.reader' : 'note.readerNamed'
  })

  private readonly length = computed(() => noteLength(this.text()))
  protected readonly count = computed(() => {
    const [count, max] = [this.length(), FEEDBACK_TEXT_MAX].map((number) =>
      numberText(number, this.texts.language())
    )
    return this.texts.key('note.count', { count, max })
  })
  protected readonly tooLong = computed(() => {
    const over = this.length() - FEEDBACK_TEXT_MAX
    if (over <= 0) return undefined
    const language = this.texts.language()
    return this.texts.key(pluralKey('note.tooLong', over, language), {
      count: numberText(over, language),
    })
  })
  protected readonly canBeSent = computed(
    () => this.length() > 0 && this.length() <= FEEDBACK_TEXT_MAX
  )

  protected readonly refused = computed(() => {
    const step = this.step()
    if (step.kind !== 'refused') return null
    return this.texts.say(refusedNotePhrase(step.refusal, this.texts.language(), this.isInDoubt()))
  })

  /** From when on the tree is more than legend, where the note may be about that. */
  protected readonly legend = computed(() => {
    const isAboutLegend = this.about()?.legendary ?? true
    const year = this.store.legendCutoffYear()
    // A year is written without a mark between its thousands.
    return isAboutLegend && !this.isAnother() && year !== undefined ? String(year) : null
  })

  constructor() {
    effect(() => {
      const isOpen = this.open()
      untracked(() => (isOpen ? this.begin() : this.leave()))
    })
    afterRenderEffect(() => this.thanks()?.nativeElement.focus())
    this.destroyed.onDestroy(() => this.leave())
  }

  protected async send(): Promise<void> {
    const { begun } = this
    if (begun === null) return
    this.step.set({ kind: 'sending' })
    const text = this.text()
    const done = this.work.begin()
    const result = await this.notes.send(begun.slug, { ...this.subject(), text }).finally(done)
    // The tree was closed meanwhile, here or in another tab: nothing typed in it stays.
    if (!this.isStillOpen(begun)) this.notes.discard(begun.slug)
    if (this.destroyed.destroyed || begun !== this.begun) return
    if (result.kind === 'sent') {
      // As it left: without what the server would not keep.
      const sent = noteToSend({ ...this.subject(), text })
      this.step.set({ kind: 'sent', text: sent.kind === 'ready' ? sent.note.text : text })
      return
    }
    this.step.set({ kind: 'refused', refusal: result })
    if (result.kind === 'locked') void this.gate.open(begun.slug)
  }

  /** The unsent note goes, and the field is for what the page offered. */
  protected discard(): void {
    if (this.begun !== null) this.notes.discard(this.begun.slug)
    this.startAfresh()
    this.area()?.focus()
  }

  private begin(): void {
    const slug = this.store.slug()
    if (slug === null) return
    this.begun = { slug, closed: this.gate.timesClosed(slug) }
    this.startAfresh()
    const unsent = this.notes.unsent(slug)
    if (unsent !== null) {
      const { text, ...subject } = unsent
      this.subject.set(subject)
      this.text.set(text)
      // Whoever sends it again is told first, as when the answer was lost.
      if (this.notes.mayHaveArrived(slug)) {
        this.step.set({ kind: 'refused', refusal: { kind: 'offline' } })
      }
    }
    void this.askWhoWrites(this.begun)
  }

  /** Closed, or its page is gone: what was typed stays for the next time. */
  private leave(): void {
    const { begun } = this
    this.begun = null
    // One that is on its way is no unsent note: it would be offered, and sent, twice.
    const isGone = this.sent() !== null || this.isSending()
    if (begun !== null && !isGone && this.isStillOpen(begun)) {
      this.notes.keep(begun.slug, { ...this.subject(), text: this.text() })
    }
    if (this.destroyed.destroyed) return
    this.startAfresh()
    this.ownName.set(null)
    this.isNameless.set(false)
  }

  private startAfresh(): void {
    const about = this.about()
    this.step.set({ kind: 'writing' })
    this.text.set('')
    this.subject.set(
      about === null ? { personId: null, page: null } : { personId: about.id, page: 'person' }
    )
  }

  private isStillOpen({ slug, closed }: { slug: string; closed: number }): boolean {
    // Whichever of the two hears first that it was locked. A tree that is asked for again, as
    // when the browser brings the page back, is not closed: nothing typed is lost for that.
    const isLocked = this.store.slug() === slug && this.store.state() === 'locked'
    return !isLocked && this.gate.timesClosed(slug) === closed
  }

  private async askWhoWrites(begun: { slug: string }): Promise<void> {
    if (this.gate.isKeeper()) return
    const own = await this.answers.own(begun.slug)
    if (this.destroyed.destroyed || begun !== this.begun || own.kind !== 'own') return
    const name = own.visitor?.name?.trim() || null
    this.ownName.set(name)
    // With a person chosen, whoever reads it does know who they say they are.
    const isSomebody = own.visitor !== null && personsOfVisitor(own.visitor.identity).length > 0
    this.isNameless.set(name === null && !isSomebody)
  }
}
