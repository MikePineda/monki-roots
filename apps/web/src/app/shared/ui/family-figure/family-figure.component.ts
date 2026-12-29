import { NgTemplateOutlet } from '@angular/common'
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import type { Face } from '../face/face'
import { RtFaceComponent } from '../face/face.component'
import type { FigureGroup } from './figure-group'

/** 1.5px, placed by its middle, as in `rt-album`. */
const UPRIGHT = 'absolute -ml-[0.75px] border-l-[1.5px] border-hairline-strong'
const LEVEL = 'absolute -mx-[0.75px] border-t-[1.5px] border-hairline-strong'
/** Large text on a phone: the figure is a list, and nothing joins its rows. */
const GONE = '@max-words:hidden'

const SEAT =
  'flex w-full min-w-0 flex-col items-center rounded-sm px-1 pt-1 text-center ' +
  '@max-words:flex-row @max-words:gap-3 @max-words:py-2 @max-words:text-left'

/** More than three in a row leave no room for a name under each face. */
const MOST_ACROSS = 3
const COLUMNS = ['grid-cols-1', 'grid-cols-1', 'grid-cols-2', 'grid-cols-3']

/**
 * The family of one person, for a phone: their parents above, the person with a ring and
 * whom they had children with beside them, joined by a double line, and their children
 * below. Under each face, its given name and what they are; each one is a link to their
 * page. It goes in an `rt-card`.
 *
 * The lines are for the eye. For a reader these are three lists with a heading each, in the
 * order they are seen. Where a name would not fit under its face (large text on a phone, a
 * row under `--container-words`) the same three lists are what is seen: a row for each
 * person, under the heading of its group.
 */
@Component({
  selector: 'rt-family-figure',
  imports: [NgTemplateOutlet, RouterLink, RtFaceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '@container block' },
  template: `
    @if (parents(); as group) {
      <div [attr.data-testid]="testId() + '.' + group.id">
        <h3 [class]="heading">{{ group.label }}</h3>
        <ul role="list" [class]="'grid @max-words:grid-cols-1 ' + parentColumns()">
          @for (one of group.people; track one.id) {
            <li class="flex min-w-0 flex-col items-center">
              <ng-container
                [ngTemplateOutlet]="seat"
                [ngTemplateOutletContext]="{ $implicit: one }"
              />
              @if ($index >= group.people.length - parentsAcross()) {
                <!-- Down to the line that joins them, however short the name over it is. -->
                <span [class]="'relative mt-1 min-h-2 w-full flex-1 ' + gone" aria-hidden="true">
                  <span data-line [class]="upright + ' inset-y-0 left-1/2'"></span>
                </span>
              }
            </li>
          }
        </ul>
        <span [class]="'relative block h-4 ' + gone" aria-hidden="true">
          @if (parentsAcross() === 2) {
            <span data-line [class]="level + ' inset-x-1/4 top-0'"></span>
          }
          <span data-line [class]="upright + ' inset-y-0 left-1/2'"></span>
        </span>
      </div>
    }
    <div class="grid grid-cols-3 @max-words:grid-cols-1">
      <div
        class="col-start-2 flex min-w-0 flex-col items-center @max-words:col-start-1"
        [attr.data-testid]="testId() + '.person'"
      >
        <div [class]="seatLook">
          <rt-face size="medium" [face]="ringed()" />
          <span class="type-caption mt-1.5 max-w-full font-bold wrap-break-word hyphens-auto">{{
            person().name
          }}</span>
        </div>
        @if (children()) {
          <span [class]="'relative mt-1 min-h-2 w-full flex-1 ' + gone" aria-hidden="true">
            <span data-line [class]="upright + ' inset-y-0 left-1/2'"></span>
          </span>
        }
      </div>
      @if (coParents(); as group) {
        <div class="min-w-0" [attr.data-testid]="testId() + '.' + group.id">
          <h3 [class]="heading">{{ group.label }}</h3>
          <ul role="list">
            @for (one of group.people; track one.id) {
              <li class="relative min-w-0">
                @if ($first) {
                  <!-- From the ring of the person to the face, at the height of their middle. -->
                  <span
                    data-line
                    [class]="
                      'absolute top-[calc(1.875rem-2px)] right-[calc(50%+1.875rem)] left-[calc(-50%+2.25rem)] h-[5px] border-y-[1.5px] border-hairline-strong ' +
                      gone
                    "
                    aria-hidden="true"
                  ></span>
                } @else {
                  <!-- Whoever comes after the first hangs from the same double line. -->
                  <span
                    data-line
                    [class]="
                      'absolute top-0 left-0 h-[calc(1.875rem+3px)] w-[calc(50%-1.875rem)] border-b-[1.5px] border-l-[1.5px] border-hairline-strong ' +
                      gone
                    "
                    aria-hidden="true"
                  ></span>
                }
                @if (!$last) {
                  <span
                    data-line
                    [class]="upright + ' top-[calc(1.875rem+2px)] bottom-0 left-0 ' + gone"
                    aria-hidden="true"
                  ></span>
                }
                <ng-container
                  [ngTemplateOutlet]="seat"
                  [ngTemplateOutletContext]="{ $implicit: one }"
                />
              </li>
            }
          </ul>
        </div>
      }
    </div>
    @if (children(); as group) {
      <div [attr.data-testid]="testId() + '.' + group.id">
        <h3 [class]="heading">{{ group.label }}</h3>
        <ul role="list" [class]="'grid @max-words:grid-cols-1 ' + childColumns()">
          @for (one of group.people; track one.id) {
            <li class="flex min-w-0 flex-col items-center">
              <span [class]="'relative block h-4 w-full shrink-0 ' + gone" aria-hidden="true">
                @if ($index < childrenAcross()) {
                  @if (childrenAcross() > 1) {
                    <span data-line [class]="level + ' top-0 ' + barOf($index)"></span>
                  }
                  <span data-line [class]="upright + ' inset-y-0 left-1/2'"></span>
                }
              </span>
              <ng-container
                [ngTemplateOutlet]="seat"
                [ngTemplateOutletContext]="{ $implicit: one }"
              />
            </li>
          }
        </ul>
      </div>
    }

    <ng-template #seat let-one>
      @if (one.link) {
        <a
          data-testid="people.person"
          [class]="seatLook + ' ring-inside transition-colors hover:text-accent'"
          [routerLink]="one.link"
        >
          <ng-container [ngTemplateOutlet]="who" [ngTemplateOutletContext]="{ $implicit: one }" />
        </a>
      } @else {
        <div [class]="seatLook">
          <ng-container [ngTemplateOutlet]="who" [ngTemplateOutletContext]="{ $implicit: one }" />
        </div>
      }
    </ng-template>
    <ng-template #who let-one>
      <rt-face size="medium" [face]="one.face" />
      <span class="flex max-w-full min-w-0 flex-col" aria-hidden="true">
        <span
          data-part="name"
          [class]="
            'type-caption mt-1.5 font-semibold wrap-break-word hyphens-auto' +
            (one.legendary ? ' italic' : '')
          "
          >{{ one.name }}</span
        >
        <span data-part="relation" class="type-caption wrap-break-word hyphens-auto text-ink-2">{{
          one.relation
        }}</span>
      </span>
      <!-- One text, with its comma where a voice takes a breath. -->
      <span class="sr-only">{{ one.fullName ?? one.name }}, {{ one.relation }}</span>
    </ng-template>
  `,
})
export class RtFamilyFigureComponent {
  /** Whoever the page is about: with the ring, and no link to itself. */
  readonly person = input.required<{ name: string; face: Face }>()
  readonly parents = input<FigureGroup | null>(null)
  readonly coParents = input<FigureGroup | null>(null)
  readonly children = input<FigureGroup | null>(null)
  /** What the test id of each group begins with. */
  readonly testId = input('figure')

  protected readonly upright = UPRIGHT
  protected readonly level = LEVEL
  protected readonly gone = GONE
  protected readonly seatLook = SEAT
  protected readonly heading =
    'type-label sr-only text-ink-2 @max-words:not-sr-only @max-words:pt-3'

  protected readonly ringed = computed<Face>(() => ({ ...this.person().face, you: true }))

  /** Two and two, when somebody has more than two: a second set of parents. */
  protected readonly parentColumns = computed(
    () => COLUMNS[Math.min(this.parents()?.people.length ?? 0, 2)]
  )
  /** In their last row, which is the one the line leaves from. */
  protected readonly parentsAcross = computed(() => {
    const count = this.parents()?.people.length ?? 0
    return count > 1 && count % 2 === 0 ? 2 : 1
  })
  /** In the first row, which is the one the line comes down to. */
  protected readonly childrenAcross = computed(() =>
    Math.min(this.children()?.people.length ?? 0, MOST_ACROSS)
  )
  protected readonly childColumns = computed(() => COLUMNS[this.childrenAcross()])

  /** From the middle of the first one to the middle of the last one. */
  protected barOf(at: number): string {
    if (at === 0) return 'left-1/2 right-0'
    return at === this.childrenAcross() - 1 ? 'left-0 right-1/2' : 'inset-x-0'
  }
}
