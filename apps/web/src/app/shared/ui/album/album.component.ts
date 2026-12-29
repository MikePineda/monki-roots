import { NgTemplateOutlet } from '@angular/common'
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import { RtFaceComponent } from '../face/face.component'
import type { AlbumFace, AlbumFamily, AlbumSide } from './album-family'

/** 52px on a phone and 92px on a desktop, and never wider than its column. */
const FACE = 'w-13 max-w-full desktop:w-23'
/** Whoever stands at the foot: 56px and 108px. */
const VIEWER_FACE = 'w-14 max-w-full desktop:w-27'
/**
 * Every upright line is placed in the same way, by the middle of a column: the pieces of one
 * line, which are in two rows of the grid, round to the same pixel.
 */
const UPRIGHT = 'absolute -ml-[0.75px] border-l-[1.5px] border-hairline-strong'
/** Large text: the pyramid is a list of rows, and nothing joins them. */
const GONE = '@max-words:hidden'
/** Under its face; with large text beside it, where a whole word has its room. */
const SEAT =
  'flex w-full flex-col items-center rounded-sm px-1 pt-1 text-center ' +
  '@max-words:flex-row @max-words:gap-3 @max-words:py-1 @max-words:text-left'
const BAR = 'absolute inset-x-1/4 top-0 -mx-[0.75px] h-1/2 border-b-[1.5px] border-hairline-strong'

/** A place of the grid, in the order of the eye. */
interface Cell {
  id: string
  /** One, or the two that share their words. */
  faces: readonly AlbumFace[]
  one: AlbumFace
  place: string
  size: string
  /** What comes down to it from the row above: `parents` joins two, `room` leaves the height. */
  above: 'parents' | 'room' | null
  /** Where the line goes on down from the bar of the row above. */
  drop: string
  /** A line leaves it for the row below. */
  hasBelow: boolean
}

const isPair = (side: AlbumSide): side is readonly [AlbumFace, AlbumFace] => Array.isArray(side)

/**
 * The family as a pyramid of faces: four grandparents, two parents and whoever looks, each
 * with a name under it, joined by lines with right angles. Each face is a link to that
 * person. Somebody who is not in the tree keeps their place as a dashed ring with words.
 *
 * Large text on a phone (a card under `--container-words`) leaves no whole word in a quarter
 * of the width: the same list is then rows, each face beside its name and what it is to you.
 *
 * It is a list, read from the top left to the foot as it is seen. The lines say who is the
 * child of whom to the eye only: `relation` says it to a reader. It goes in an `rt-card`.
 */
@Component({
  selector: 'rt-album',
  imports: [NgTemplateOutlet, RouterLink, RtFaceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '@container block' },
  template: `
    @if (hint(); as hint) {
      <p class="type-label pb-4 text-ink-2 max-desktop:hidden">{{ hint }}</p>
    }
    <!-- Out to the edge of the card: four names side by side need the room on a phone. -->
    <ul class="-mx-2 grid grid-cols-4 @max-words:block" role="list" [attr.aria-label]="label()">
      @for (cell of cells(); track cell.id) {
        <li [class]="'flex min-w-0 flex-col items-center ' + cell.place">
          @if (cell.above) {
            <span
              [class]="'relative block h-5 w-full shrink-0 desktop:h-6 ' + gone"
              aria-hidden="true"
            >
              @if (cell.above === 'parents') {
                <span data-line [class]="upright + ' top-0 left-1/4 h-1/2'"></span>
                <span data-line [class]="upright + ' top-0 left-3/4 h-1/2'"></span>
                <span data-line [class]="bar"></span>
                <span data-line [class]="upright + ' top-1/2 bottom-0 ' + cell.drop"></span>
              }
            </span>
          }
          @if (cell.one.link; as link) {
            <a [class]="seat + ' transition-colors hover:text-accent'" [routerLink]="link">
              <ng-container
                [ngTemplateOutlet]="who"
                [ngTemplateOutletContext]="{ $implicit: cell }"
              />
            </a>
          } @else {
            <div [class]="seat">
              <ng-container
                [ngTemplateOutlet]="who"
                [ngTemplateOutletContext]="{ $implicit: cell }"
              />
            </div>
          }
          @if (cell.hasBelow) {
            <!-- Down to the next row, however short the name over it is. -->
            <span [class]="'relative mt-1 min-h-1.5 w-full flex-1 ' + gone" aria-hidden="true">
              @for (
                at of cell.faces.length === 1 ? ['left-1/2'] : ['left-1/4', 'left-3/4'];
                track at
              ) {
                <span data-line [class]="upright + ' inset-y-0 ' + at"></span>
              }
            </span>
          }
        </li>
      }
    </ul>

    <ng-template #who let-cell>
      <span
        class="flex w-full justify-around @max-words:w-auto @max-words:shrink-0 @max-words:gap-1"
      >
        @for (face of cell.faces; track $index) {
          <span [class]="cell.size">
            <rt-face
              size="fill"
              [face]="face.face"
              [alt]="face.name === '' ? (face.face.initials ?? '') : ''"
            />
          </span>
        }
      </span>
      <span
        class="contents @max-words:flex @max-words:min-w-0 @max-words:flex-1 @max-words:flex-col"
      >
        @if (cell.one.name) {
          <span
            class="type-caption mt-1.5 max-w-full font-semibold wrap-anywhere hyphens-auto @max-words:mt-0 @max-words:hyphens-manual"
            data-part="name"
            [attr.aria-hidden]="cell.one.relation ? true : null"
            >{{ cell.one.name }}</span
          >
          @if (cell.one.relation) {
            <!-- Without its lines the picture does not say who is whose child: the words do. -->
            <span class="type-caption hidden text-ink-2 @max-words:block" aria-hidden="true">{{
              cell.one.relation
            }}</span>
            <!-- One text, with its comma where a voice takes a breath. -->
            <span class="sr-only">{{ cell.one.name }}, {{ cell.one.relation }}</span>
          }
        }
        @if (cell.one.note) {
          <span class="type-caption max-w-full wrap-anywhere text-ink-2">
            {{ cell.one.note }}
          </span>
        }
      </span>
    </ng-template>
  `,
})
export class RtAlbumComponent {
  readonly family = input.required<AlbumFamily>()
  /** What the list is: "Tú, tus papás y tus abuelos". */
  readonly label = input.required<string>()
  /** The line above it on a desktop, which has room to say what a press does. */
  readonly hint = input<string>()

  protected readonly upright = UPRIGHT
  protected readonly bar = BAR
  protected readonly gone = GONE
  protected readonly seat = SEAT

  protected readonly cells = computed<Cell[]>(() => {
    const { sides, parents, viewer, beyond } = this.family()
    const cell = (id: string, faces: readonly AlbumFace[], rest: Partial<Cell>): Cell => ({
      ...{ id, faces, one: faces[0], size: FACE, above: null, place: '' },
      ...{ drop: 'left-1/2', hasBelow: true, ...rest },
    })
    const over = (beyond?.people ?? []).map((one, at) => {
      const start = beyond?.side === 1 ? 'col-start-3' : 'col-start-1'
      return cell(`beyond.${at}`, [one], { place: at === 0 ? start : '' })
    })
    const above = beyond ? ('room' as const) : null
    const grandparents = sides.flatMap((side, at) => {
      const start = at === 0 ? 'col-start-1' : ''
      if (isPair(side)) {
        return side.map((one, which) =>
          cell(`side.${at}.${which}`, [one], { above, place: which === 0 ? start : '' })
        )
      }
      const isBelowThem = beyond?.side === at
      return cell(`side.${at}`, [side, side], {
        above: isBelowThem ? 'parents' : above,
        drop: beyond?.child === 1 ? 'left-3/4' : 'left-1/4',
        place: `col-span-2 ${start}`,
      })
    })
    return [
      ...over,
      ...grandparents,
      ...parents.map((one, at) =>
        cell(`parent.${at}`, [one], { above: 'parents', place: 'col-span-2' })
      ),
      cell('viewer', [viewer], {
        ...{ above: 'parents', place: 'col-span-4', size: VIEWER_FACE, hasBelow: false },
      }),
    ]
  })
}
