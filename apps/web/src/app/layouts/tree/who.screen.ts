import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core'
import { ActivatedRoute, Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { EntryText } from '../../core/navigation/entry_text'
import { TreeStore } from '../../core/tree/tree.store'
import { WHO_PATH } from '../../domain/address/tree_path'
import { descendantQuestionKey, invitedLineKey } from '../../domain/invitation/descendant_words'
import { invitedViewer } from '../../domain/invitation/invitation_address'
import type { ViewerQuestion } from '../../domain/invitation/viewer_question'
import type { DescendantViewer } from '../../domain/tree/descendant_viewer'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { PreferencesComponent } from '../preferences/preferences'
import { LineQuestion } from '../search/line_question'
import { WhoOrOutside } from '../search/who_or_outside'
import { namelessKey } from '../../domain/tree/nameless_key'

/** One question is on screen at a time. */
const NOT_NOW_MEANS = 'who-not-now-means'

/**
 * What a tree asks before its pages: who looks at it, on a device that remembers nobody,
 * or whether the link that brought somebody is right about them. Nothing changes until
 * somebody answers, and "not now" leaves the tree as its root sees it, which the question
 * says by name. It is the first screen of a relative who may read another language, so the
 * language and the theme are here too.
 */
@Component({
  selector: 'app-who-screen',
  imports: [
    PreferencesComponent,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
    LineQuestion,
    WhoOrOutside,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="lg">
      @if (invitedId() === undefined) {
        <app-who-or-outside
          [heading]="'who.first.title' | transloco"
          [familyOf]="seenAs()"
          (choose)="choose($event)"
          (descend)="descend($event)"
        />
        <rt-stack gap="sm">
          <button
            rt-button
            type="button"
            data-testid="who.notNow"
            [attr.aria-describedby]="seenAs() === null ? null : notNowMeans"
            (click)="notNow()"
          >
            {{ 'who.notNow' | transloco }}
          </button>
          @if (seenAs(); as name) {
            <p rtText="label" data-testid="who.notNowMeans" [id]="notNowMeans">
              {{ 'who.notNowMeans' | transloco: { name } }}
            </p>
          }
        </rt-stack>
      } @else if (asksLine(); as line) {
        <!-- "It's me", to a link that does not say through whom: its reader says the rest. -->
        <app-line-question
          [personId]="line.personId"
          [steps]="line.steps"
          [backLabel]="'who.invitedDescendant.back' | transloco"
          (descend)="descend($event)"
          (back)="saidYes.set(false)"
        />
      } @else if (invited(); as invited) {
        <rt-stack gap="sm">
          <h1 rtText="display" tabindex="-1" data-testid="invited.title">
            {{
              titleKey()
                | transloco: { name: invited.name.trim() || (namelessKey(invited) | transloco) }
            }}
          </h1>
          <p rtText="body" rtTextTone="secondary">{{ words() + '.text' | transloco }}</p>
          @if (saidKey(); as said) {
            <!-- What "It's me" would say of the way up: the reader answers that too. -->
            <p rtText="body" data-testid="invited.line">
              {{ said | transloco }}
              @if (partner(); as partner) {
                {{
                  'who.invitedDescendant.also'
                    | transloco: { name: partner.name.trim() || (namelessKey(partner) | transloco) }
                }}
              }
            </p>
          }
          @if (invited.living && invited.name.trim() === '') {
            <rt-note
              icon="lock"
              data-testid="invited.hidden"
              [text]="words() + '.hidden' | transloco"
            />
          }
        </rt-stack>
        <rt-stack gap="sm">
          <button
            rt-button
            type="button"
            variant="primary"
            data-testid="invited.yes"
            (click)="accept(invited.id)"
          >
            {{ 'who.invited.yes' | transloco }}
          </button>
          <button rt-button type="button" data-testid="invited.no" (click)="declined.emit()">
            {{ 'who.invited.no' | transloco }}
          </button>
        </rt-stack>
      } @else if (persons.error()) {
        <rt-empty-state
          data-testid="invited.failed"
          icon="circle-alert"
          [level]="1"
          [heading]="'tree.failedTitle' | transloco"
          [text]="'tree.failedText' | transloco"
        >
          <button rt-button type="button" (click)="store.restart()">
            {{ 'tree.retry' | transloco }}
          </button>
        </rt-empty-state>
      } @else {
        <rt-loading-state data-testid="invited.loading" [label]="'tree.loading' | transloco" />
      }
      @if (invitedId() === undefined || (invited() && !asksLine())) {
        <app-preferences scope="who" [listed]="true" />
      }
    </rt-stack>
  `,
})
export class WhoScreen {
  protected readonly namelessKey = namelessKey

  protected readonly store = inject(TreeStore)
  private readonly typed = inject(EntryText)
  private readonly texts = inject(PhraseTexts)
  private readonly router = inject(Router)
  /** The frame of the tree, whose pages wait behind the question. */
  private readonly frame = inject(ActivatedRoute)

  protected readonly notNowMeans = NOT_NOW_MEANS

  /** Never `none`: then the pages are on screen instead. */
  readonly question = input.required<ViewerQuestion>()
  /** "I'm somebody else": the invitation does not count any more. */
  readonly declined = output<void>()

  /** Set when the link names an ancestor of its reader, and not the reader. */
  protected readonly descends = computed(() => {
    const question = this.question()
    return question.kind === 'invitedDescendant' ? question.of : null
  })
  /** Whom the link names: its reader, or the ancestor that its reader descends from. */
  protected readonly invitedId = computed(() => {
    const question = this.question()
    return question.kind === 'invited' ? question.personId : this.descends()?.personId
  })
  /** The texts of the question in hand: "Are you …?" or "Are you a child of …?". */
  protected readonly words = computed(() =>
    this.descends() === null ? 'who.invited' : 'who.invitedDescendant'
  )
  /** "It's me" was said to a link that leaves the way up to its reader. Another link starts again. */
  protected readonly saidYes = linkedSignal({
    source: () => `${this.descends()?.steps} ${this.invitedId()}`,
    computation: () => false,
  })
  protected readonly asksLine = computed(() => {
    const descends = this.descends()
    return this.saidYes() && descends !== null && descends.line === null ? descends : null
  })
  protected readonly titleKey = computed(() => {
    const descends = this.descends()
    return descends === null ? 'who.invited.title' : descendantQuestionKey(descends.steps)
  })
  /** "According to the link, …": set when the link says the way up. */
  protected readonly saidKey = computed(() => {
    const line = this.descends()?.line ?? null
    return line === null ? null : invitedLineKey(line)
  })
  protected readonly persons = this.store.persons(() => {
    const id = this.invitedId()
    const partnerId = this.descends()?.partnerId ?? null
    return id === undefined ? undefined : partnerId === null ? [id] : [id, partnerId]
  })
  /** Whoever the link names, as the tree serves them: a hidden name stays hidden here. */
  protected readonly invited = computed(() => {
    const id = this.invitedId()
    const persons = this.persons.hasValue() ? this.persons.value() : []
    return persons.find((person) => person.id === id)
  })

  /** The second ancestor that the link names, as the tree serves them. */
  protected readonly partner = computed(() => {
    const id = this.descends()?.partnerId ?? null
    const persons = this.persons.hasValue() ? this.persons.value() : []
    return id === null ? undefined : persons.find((person) => person.id === id)
  })

  private readonly names = lastValue(this.store.viewerNames())
  /**
   * Whom the tree is seen as while nobody answered, its root, in the words for a name
   * that the tree hides. `null` until the tree has told.
   */
  protected readonly seenAs = computed(() => {
    const names = this.names()
    return names === undefined
      ? null
      : names.root.name.trim() || this.texts.key(namelessKey(names.root))
  })

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    let asked: HTMLElement | null = null
    // Each question takes the place of a screen whose focus went with it: its heading takes it.
    afterRenderEffect(() => {
      this.invitedId()
      this.invited()
      // The question of the way up takes the focus for itself.
      const heading = this.asksLine() === null ? host.querySelector('h1') : null
      if (heading !== null && heading !== asked) heading.focus()
      asked = heading
    })
  }

  protected async choose(personId: string): Promise<void> {
    await this.leaveItsOwnPage()
    if (this.store.chooseViewer(personId)) this.forgetTyped()
  }

  /** Somebody the tree does not have said whose descendant they are. */
  protected async descend(viewer: DescendantViewer): Promise<void> {
    await this.leaveItsOwnPage()
    if (this.store.chooseDescendantOf(viewer)) this.forgetTyped()
  }

  /** "It's me": the reader is the person of the link, or the descendant it speaks of. */
  protected async accept(personId: string): Promise<void> {
    const descends = this.descends()
    if (descends === null) return this.choose(personId)
    const whole = invitedViewer(descends)
    // A link that does not say through whom: nothing is guessed, its reader is asked.
    if (whole === null) this.saidYes.set(true)
    else await this.descend(whole)
  }

  protected async notNow(): Promise<void> {
    await this.leaveItsOwnPage()
    this.store.chooseNobody()
    this.forgetTyped()
  }

  /**
   * The page of "Who am I?" would ask again what was just answered: from its address an
   * answer leads to the cover. It moves before the answer, so that page is never drawn.
   */
  private async leaveItsOwnPage(): Promise<void> {
    if (this.frame.firstChild?.snapshot.routeConfig?.path !== WHO_PATH) return
    await this.router.navigate(['./'], {
      relativeTo: this.frame,
      queryParamsHandling: 'preserve',
      replaceUrl: true,
    })
  }

  /** The page that comes now has the same entry of the history: a name typed here is not its text. */
  private forgetTyped(): void {
    this.typed.write('')
  }
}
