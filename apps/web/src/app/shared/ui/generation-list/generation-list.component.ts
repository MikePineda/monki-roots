import { NgTemplateOutlet } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core'
import { RouterLink } from '@angular/router'
import type { BranchRef } from '../branch/branch'
import { isDesktopWide } from '../breakpoint/desktop-width'
import { RtButtonComponent } from '../button/button.component'
import type { Face } from '../face/face'
import { RtIconComponent } from '../icon/icon.component'
import { RtListRowComponent } from '../list-row/list-row.component'
import { RtListComponent } from '../list/list.component'
import { RtPersonRowComponent } from '../person-row/person-row.component'

/** A person of the list, whose name is always in sight. */
export interface ListedPerson {
  /** Of the row: somebody who is in two places has two. */
  id: string
  name: string
  face: Face
  /** The years and what they are to the reader: "1931–c. 1974 · tu abuela". */
  detail?: string
  branch?: BranchRef
  legendary?: boolean
  /** Their page; `null` for whoever has none. */
  link: string | null
}

export interface ListedGeneration {
  id: number
  /** Who they are and how many: "Tus abuelos · 4 personas". */
  label: string
  /** On the button that leads to them: "Abuelos". */
  short: string
  /** How many of them are known, when some are not. */
  detail?: string
  people: readonly ListedPerson[]
}

const PILL =
  'type-label ring-inside flex min-h-(--target) cursor-pointer items-center gap-2 self-start ' +
  'rounded-full border border-hairline-strong bg-surface-1 px-4 py-1 text-left text-accent ' +
  'transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent-hover ' +
  'active:text-accent-pressed'

let created = 0

/**
 * Everybody, generation by generation: a face, the whole name, and one line with the years
 * and what they are to whoever reads.
 *
 * - A phone reads one generation at a time. A pill says which and opens the others; two quiet
 *   buttons at the foot go one down and one up, and the focus goes back to the pill, at the
 *   top of the new one.
 * - The side of a desktop, in an `rt-person-panel`, runs on from one to the next under small
 *   labels.
 */
@Component({
  selector: 'rt-generation-list',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    RtButtonComponent,
    RtIconComponent,
    RtListComponent,
    RtListRowComponent,
    RtPersonRowComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'class': 'flex min-w-0 flex-col gap-3', 'role': 'group', '[attr.aria-label]': 'label()' },
  template: `
    @if (isDesktop()) {
      @for (one of generations(); track one.id) {
        <section [attr.aria-labelledby]="listId + '-' + one.id">
          <h3 class="type-label text-ink-2" [id]="listId + '-' + one.id">{{ one.label }}</h3>
          @if (one.detail) {
            <p class="type-caption text-ink-2">{{ one.detail }}</p>
          }
          <ng-container [ngTemplateOutlet]="rows" [ngTemplateOutletContext]="{ one }" />
        </section>
      }
    } @else if (chosen(); as one) {
      <button
        #pill
        type="button"
        data-testid="people.generation"
        [class]="pillLook"
        [attr.aria-expanded]="open()"
        [attr.aria-controls]="open() ? listId : null"
        (click)="open.set(!open())"
      >
        <span class="min-w-0 wrap-anywhere">{{ one.label }}</span>
        <rt-icon [name]="open() ? 'chevron-up' : 'chevron-down'" />
      </button>
      @if (open()) {
        <div
          role="group"
          class="rounded-md bg-surface-1 px-4 py-1"
          [id]="listId"
          [attr.aria-label]="choiceLabel()"
        >
          <ul rt-list>
            @for (other of generations(); track other.id) {
              <li>
                <button
                  rt-list-row
                  type="button"
                  [attr.data-testid]="'people.choice.' + other.id"
                  [heading]="other.label"
                  [detail]="other.detail"
                  [selected]="other.id === one.id"
                  (click)="go(other.id)"
                ></button>
              </li>
            }
          </ul>
        </div>
      }
      @if (one.detail) {
        <p class="type-label text-ink-2">{{ one.detail }}</p>
      }
      <div class="rounded-md bg-surface-1 px-4 py-1">
        <ng-container [ngTemplateOutlet]="rows" [ngTemplateOutletContext]="{ one }" />
      </div>
      <div class="flex flex-wrap gap-2 *:flex-1">
        @if (below(); as other) {
          <button
            rt-button
            type="button"
            variant="step"
            data-testid="people.down"
            (click)="go(other.id)"
          >
            <rt-icon name="arrow-down" />
            {{ other.short }}
          </button>
        }
        @if (above(); as other) {
          <button
            rt-button
            type="button"
            variant="step"
            data-testid="people.up"
            (click)="go(other.id)"
          >
            <rt-icon name="arrow-up" />
            {{ other.short }}
          </button>
        }
      </div>
    }
    <ng-template #rows let-one="one">
      <ul rt-list [attr.aria-label]="labelOf(one)">
        @for (person of peopleOf(one); track person.id) {
          <li>
            @if (person.link; as link) {
              <a
                rt-person-row
                data-testid="people.row"
                [attr.data-person]="person.id"
                [routerLink]="link"
                [name]="person.name"
                [face]="person.face"
                [detail]="person.detail"
                [branch]="person.branch"
                [legendary]="person.legendary ?? false"
                [dense]="isDesktop()"
              ></a>
            } @else {
              <div
                rt-person-row
                data-testid="people.row"
                [attr.data-person]="person.id"
                [name]="person.name"
                [face]="person.face"
                [detail]="person.detail"
                [branch]="person.branch"
                [legendary]="person.legendary ?? false"
                [dense]="isDesktop()"
              ></div>
            }
          </li>
        }
      </ul>
    </ng-template>
  `,
})
export class RtGenerationListComponent {
  /** The nearest first, none of them empty. */
  readonly generations = input.required<readonly ListedGeneration[]>()
  /** Which one a phone reads. One that is not there gives way to the farthest that is. */
  readonly value = model.required<number>()
  readonly label = input.required<string>()
  /** What the pill opens: "Qué generación se ve". */
  readonly choiceLabel = input.required<string>()

  protected readonly isDesktop = isDesktopWide()
  protected readonly open = signal(false)
  protected readonly listId = `rt-generation-list-${++created}`
  protected readonly pillLook = PILL
  /** A template of its own has no types. */
  protected readonly peopleOf = ({ people }: ListedGeneration) => people
  protected readonly labelOf = ({ label }: ListedGeneration) => label

  private readonly pill = viewChild<ElementRef<HTMLElement>>('pill')
  private readonly injector = inject(Injector)
  private readonly at = computed(() => {
    const found = this.generations().findIndex(({ id }) => id === this.value())
    return found < 0 ? this.generations().length - 1 : found
  })
  protected readonly chosen = computed(() => this.generations().at(this.at()))
  protected readonly below = computed(() => this.generations()[this.at() - 1])
  protected readonly above = computed(() => this.generations()[this.at() + 1])

  protected go(id: number): void {
    this.open.set(false)
    this.value.set(id)
    // What was pressed can be gone, and the new generation is read from its top.
    afterNextRender(() => this.pill()?.nativeElement.focus(), { injector: this.injector })
  }
}
