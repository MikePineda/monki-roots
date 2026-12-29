import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  input,
  model,
  output,
  viewChild,
} from '@angular/core'
import { RtButtonComponent } from '../button/button.component'
import { RtFaceComponent } from '../face/face.component'
import { RtModeTabsComponent, type ModeTab } from '../mode-tabs/mode-tabs.component'
import { RtPersonRowComponent } from '../person-row/person-row.component'
import { RtRelationPillComponent } from '../relation-pill/relation-pill.component'
import type { PanelPerson } from './panel-person'

/** The person who was chosen, or everybody in the drawing. */
export type PanelView = 'person' | 'list'

let created = 0

/**
 * The side of a drawing on a desktop, in an `rt-split`: whoever was chosen in it, and
 * everybody in it as a list, under two tabs. It is as tall as the drawing and what does not
 * fit scrolls inside it, so a long list never makes the page longer.
 *
 * - `rtPanelActions`: the ways on, at the foot of the person: "Ver su página" filled, and one
 *   as text.
 * - `rtPanelList`: the list. On a phone it is all that this shows: there the person is an
 *   `rt-person-peek`, and the list a mode of the page.
 *
 * With nobody chosen it says so, and offers the list.
 */
@Component({
  selector: 'rt-person-panel',
  imports: [
    RtButtonComponent,
    RtFaceComponent,
    RtModeTabsComponent,
    RtPersonRowComponent,
    RtRelationPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block min-w-0 desktop:min-h-96 desktop:flex-1' },
  template: `
    <div class="flex min-w-0 flex-col gap-3 desktop:absolute desktop:inset-0">
      <rt-mode-tabs
        class="max-desktop:hidden"
        testId="panel.tab"
        [label]="label()"
        [tabs]="tabs()"
        [panel]="panelId"
        [(value)]="view"
      />
      <div
        role="tabpanel"
        [id]="panelId"
        [attr.aria-label]="view() === 'list' ? listLabel() : personLabel()"
        class="min-w-0 text-ink-1 flex flex-col desktop:min-h-0 desktop:flex-1 desktop:overflow-hidden desktop:rounded-lg desktop:bg-surface-1"
      >
        @if (view() === 'list') {
          <div class="min-w-0 desktop:min-h-0 desktop:flex-1 desktop:overflow-y-auto desktop:p-5">
            <ng-content select="[rtPanelList]" />
          </div>
        } @else if (person(); as person) {
          <div
            #about
            class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5 max-desktop:hidden"
            data-testid="panel.person"
          >
            <div class="flex items-center gap-4">
              <span class="w-26 shrink-0"><rt-face size="fill" [face]="person.face" /></span>
              <div class="min-w-0 flex-1 wrap-anywhere" aria-live="polite">
                <div
                  [class]="person.legendary ? 'type-name-legendary text-ink-2' : 'type-title'"
                  role="heading"
                  aria-level="2"
                >
                  {{ person.name }}
                </div>
                @for (line of person.lines; track $index) {
                  <p class="type-year text-ink-2">{{ line }}</p>
                }
              </div>
            </div>
            @if (person.relation; as relation) {
              <rt-relation-pill [text]="relation" [branch]="person.branch" />
            }
            @if (person.way; as way) {
              <p class="type-year wrap-anywhere text-ink-2" data-testid="panel.way">
                {{ way.label }}
                @for (step of way.steps; track $index) {
                  <span class="text-ink-1">{{ step }}</span>
                  @if (!$last) {
                    <span aria-hidden="true"> › </span>
                  }
                }
              </p>
            }
            @for (group of person.groups; track group.id) {
              <div>
                <h3 class="type-label text-ink-2" [id]="panelId + group.id">{{ group.label }}</h3>
                <ul
                  class="divide-y divide-hairline"
                  [attr.aria-labelledby]="panelId + group.id"
                  [attr.data-testid]="'panel.' + group.id"
                >
                  @for (one of group.people; track one.id) {
                    <li>
                      @if (one.isFixed) {
                        <div
                          rt-person-row
                          dense
                          [name]="one.name"
                          [face]="one.face"
                          [detail]="one.detail"
                          [legendary]="one.legendary ?? false"
                        ></div>
                      } @else {
                        <button
                          rt-person-row
                          dense
                          type="button"
                          [name]="one.name"
                          [face]="one.face"
                          [detail]="one.detail"
                          [legendary]="one.legendary ?? false"
                          (click)="choose.emit(one.id)"
                        ></button>
                      }
                    </li>
                  }
                </ul>
              </div>
            }
          </div>
          <!-- Outside of what scrolls: the way on is always in sight. -->
          <div
            class="flex flex-wrap items-center gap-2 border-t border-hairline px-5 py-3 max-desktop:hidden"
          >
            <ng-content select="[rtPanelActions]" />
          </div>
        } @else {
          <div
            class="flex flex-col items-start gap-2 p-5 max-desktop:hidden"
            data-testid="panel.nobody"
          >
            <div class="type-title text-balance" role="heading" aria-level="2">
              {{ nobodyHeading() }}
            </div>
            <p class="type-body mb-2 text-ink-2">{{ nobodyText() }}</p>
            <button rt-button type="button" data-testid="panel.seeList" (click)="view.set('list')">
              {{ seeListLabel() }}
            </button>
          </div>
        }
      </div>
    </div>
  `,
})
export class RtPersonPanelComponent {
  /** What the two tabs are of. */
  readonly label = input.required<string>()
  /** The given name of whoever was chosen, or what the tab says while nobody is. */
  readonly personLabel = input.required<string>()
  /** "Lista de todos". */
  readonly listLabel = input.required<string>()
  /** `null` while nobody was chosen. */
  readonly person = input<PanelPerson | null>(null)
  readonly nobodyHeading = input.required<string>()
  /** What to do to choose somebody. */
  readonly nobodyText = input.required<string>()
  readonly seeListLabel = input.required<string>()
  readonly view = model<PanelView>('person')
  /** A relative of theirs, by id. */
  readonly choose = output<string>()

  protected readonly panelId = `rt-person-panel-${++created}`
  protected readonly tabs = computed<ModeTab<PanelView>[]>(() => [
    { value: 'person', label: this.personLabel() },
    { value: 'list', label: this.listLabel() },
  ])
  private readonly about = viewChild<ElementRef<HTMLElement>>('about')
  /** Who it is, in what tells apart two of one name: the rest of them can arrive later. */
  private readonly whoItIs = computed(() => {
    const person = this.person()
    return person && [person.name, ...person.lines, ...(person.way?.steps ?? [])].join('\n')
  })

  constructor() {
    // Somebody else is read from their name, however far down their relative was read.
    afterRenderEffect(() => {
      if (this.whoItIs() === null) return
      const about = this.about()?.nativeElement
      if (about) about.scrollTop = 0
    })
  }
}
