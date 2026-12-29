import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { EntryText } from '../../core/navigation/entry_text'
import { TreeStore } from '../../core/tree/tree.store'
import type { ViewerQuestion } from '../../domain/invitation/viewer_question'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { WhoQuestion } from '../search/who_question'

/**
 * What a tree asks before its pages: who looks at it, on a device that remembers nobody,
 * or whether the link that brought somebody is right about them. Nothing changes until
 * somebody answers, and "not now" leaves the tree as its root sees it.
 */
@Component({
  selector: 'app-who-screen',
  imports: [
    RtButtonComponent,
    RtEmptyStateComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
    WhoQuestion,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (invitedId() === undefined) {
      <rt-stack gap="lg">
        <app-who-question [heading]="'who.first.title' | transloco" (choose)="choose($event)" />
        <button rt-button type="button" data-testid="who.notNow" (click)="notNow()">
          {{ 'who.notNow' | transloco }}
        </button>
      </rt-stack>
    } @else if (invited(); as invited) {
      <rt-stack gap="lg">
        <rt-stack gap="sm">
          <h1 rtText="display" tabindex="-1" data-testid="invited.title">
            {{
              'who.invited.title'
                | transloco: { name: invited.name.trim() || ('viewer.hidden' | transloco) }
            }}
          </h1>
          <p rtText="body" rtTextTone="secondary">{{ 'who.invited.text' | transloco }}</p>
          @if (invited.living && invited.name.trim() === '') {
            <rt-note
              icon="lock"
              data-testid="invited.hidden"
              [text]="'who.invited.hidden' | transloco"
            />
          }
        </rt-stack>
        <rt-stack gap="sm">
          <button
            rt-button
            type="button"
            variant="primary"
            data-testid="invited.yes"
            (click)="store.chooseViewer(invited.id)"
          >
            {{ 'who.invited.yes' | transloco }}
          </button>
          <button rt-button type="button" data-testid="invited.no" (click)="declined.emit()">
            {{ 'who.invited.no' | transloco }}
          </button>
        </rt-stack>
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
  `,
})
export class WhoScreen {
  protected readonly store = inject(TreeStore)
  private readonly typed = inject(EntryText)

  /** Never `none`: then the pages are on screen instead. */
  readonly question = input.required<ViewerQuestion>()
  /** "I'm somebody else": the invitation does not count any more. */
  readonly declined = output<void>()

  protected readonly invitedId = computed(() => {
    const question = this.question()
    return question.kind === 'invited' ? question.personId : undefined
  })
  protected readonly persons = this.store.persons(() => {
    const id = this.invitedId()
    return id === undefined ? undefined : [id]
  })
  /** Whoever the link names, as the tree serves them: a hidden name stays hidden here. */
  protected readonly invited = computed(() => {
    const id = this.invitedId()
    const persons = this.persons.hasValue() ? this.persons.value() : []
    return persons.find((person) => person.id === id)
  })

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    let asked: HTMLElement | null = null
    // Each question takes the place of a screen whose focus went with it: its heading takes it.
    afterRenderEffect(() => {
      this.invitedId()
      this.invited()
      const heading = host.querySelector('h1')
      if (heading !== null && heading !== asked) heading.focus()
      asked = heading
    })
  }

  protected choose(personId: string): void {
    if (this.store.chooseViewer(personId)) this.forgetTyped()
  }

  protected notNow(): void {
    this.store.chooseNobody()
    this.forgetTyped()
  }

  /** The page that comes now has the same entry of the history: a name typed here is not its text. */
  private forgetTyped(): void {
    this.typed.write('')
  }
}
