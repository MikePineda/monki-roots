import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  input,
  model,
  viewChild,
} from '@angular/core'
import { isDesktopWide } from '../breakpoint/desktop-width'
import { RtButtonComponent } from '../button/button.component'
import { RtModeTabsComponent, type ModeTab } from '../mode-tabs/mode-tabs.component'

/** The country that was chosen, or what the panel has when none is. */
export type PlaceView = 'place' | 'list'

/** The country that was chosen, in words. */
export interface PanelPlace {
  name: string
  /** How many and when, one per line. */
  lines: readonly string[]
}

let created = 0

/**
 * The side of a map on a desktop, in an `rt-split`: the country that was chosen with whoever
 * was born there, and all of the countries, under two tabs. As in an `rt-person-panel` it is
 * as tall as the drawing and what does not fit scrolls inside it.
 *
 * On a phone it has no tabs and no paper of its own: the chosen country comes first and the
 * list under it, each in its cards (`rt-card` with `inPanel`).
 *
 * - `rtPanelPlace`: who they are.
 * - `rtPanelActions`: what one can do with the country, always in sight on a desktop.
 * - `rtPanelList`: the countries.
 */
@Component({
  selector: 'rt-place-panel',
  imports: [RtButtonComponent, RtModeTabsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block min-w-0 desktop:min-h-96 desktop:flex-1' },
  template: `
    <div class="flex min-w-0 flex-col gap-4 desktop:absolute desktop:inset-0 desktop:gap-3">
      @if (isDesktop()) {
        <rt-mode-tabs
          testId="panel.tab"
          [label]="label()"
          [tabs]="tabs()"
          [panel]="panelId"
          [(value)]="view"
        />
      }
      <div
        class="flex min-w-0 flex-col gap-4 text-ink-1 desktop:min-h-0 desktop:flex-1 desktop:gap-0 desktop:overflow-hidden desktop:rounded-lg desktop:bg-surface-1"
        [id]="panelId"
        [attr.role]="isDesktop() ? 'tabpanel' : null"
        [attr.aria-label]="isDesktop() ? (view() === 'list' ? listLabel() : placeLabel()) : null"
      >
        @if (isDesktop() ? view() === 'place' : place() !== null) {
          @if (place(); as place) {
            <div
              #about
              class="flex min-w-0 flex-col gap-3 desktop:min-h-0 desktop:flex-1 desktop:overflow-y-auto desktop:p-5"
              data-testid="panel.place"
            >
              <div class="wrap-anywhere" #heading tabindex="-1">
                <div class="type-title" role="heading" aria-level="2">{{ place.name }}</div>
                @for (line of place.lines; track $index) {
                  <p class="type-year text-ink-2">{{ line }}</p>
                }
              </div>
              <ng-content select="[rtPanelPlace]" />
            </div>
            <div
              class="flex flex-wrap items-center gap-2 desktop:border-t desktop:border-hairline desktop:px-5 desktop:py-3"
            >
              <ng-content select="[rtPanelActions]" />
            </div>
          } @else {
            <div class="flex flex-col items-start gap-2 p-5" data-testid="panel.nowhere">
              <div class="type-title text-balance" role="heading" aria-level="2">
                {{ nowhereHeading() }}
              </div>
              <p class="type-body mb-2 text-ink-2">{{ nowhereText() }}</p>
              <button
                rt-button
                type="button"
                data-testid="panel.seeList"
                (click)="view.set('list')"
              >
                {{ listLabel() }}
              </button>
            </div>
          }
        }
        @if (!isDesktop() || view() === 'list') {
          <div
            class="flex min-w-0 flex-col gap-4 desktop:min-h-0 desktop:flex-1 desktop:overflow-y-auto desktop:p-5"
          >
            <ng-content select="[rtPanelList]" />
          </div>
        }
      </div>
    </div>
  `,
})
export class RtPlacePanelComponent {
  /** What the two tabs are of. */
  readonly label = input.required<string>()
  /** The chosen country, or what the tab says while none is. */
  readonly placeLabel = input.required<string>()
  /** "Todos los países". */
  readonly listLabel = input.required<string>()
  /** `null` while none was chosen. */
  readonly place = input<PanelPlace | null>(null)
  readonly nowhereHeading = input.required<string>()
  /** What to do to choose one. */
  readonly nowhereText = input.required<string>()
  readonly view = model<PlaceView>('list')

  protected readonly isDesktop = isDesktopWide()
  protected readonly panelId = `rt-place-panel-${++created}`
  protected readonly tabs = computed<ModeTab<PlaceView>[]>(() => [
    { value: 'place', label: this.placeLabel() },
    { value: 'list', label: this.listLabel() },
  ])
  private readonly injector = inject(Injector)
  private readonly about = viewChild<ElementRef<HTMLElement>>('about')
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading')
  private readonly name = computed(() => this.place()?.name ?? null)

  constructor() {
    // Another country is read from its name, however far down the one before was read.
    afterRenderEffect(() => {
      if (this.name() === null) return
      const about = this.about()?.nativeElement
      if (about) about.scrollTop = 0
    })
  }

  /** Brings the reader to the country, for a list that is far from it. */
  focusPlace(): void {
    afterNextRender(() => this.heading()?.nativeElement.focus(), { injector: this.injector })
  }
}
