import { NgTemplateOutlet } from '@angular/common'
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core'
import { RouterLink } from '@angular/router'
import { RtButtonComponent } from '../button/button.component'
import { RtCardComponent } from '../card/card.component'
import { RtIconComponent } from '../icon/icon.component'
import { RtListComponent } from '../list/list.component'
import { RtListRowComponent } from '../list-row/list-row.component'
import { RtPersonRowComponent } from '../person-row/person-row.component'
import { RtSplitComponent } from '../split/split.component'
import type { AnswerLink, FoundPerson, FoundSurname } from './search-answer'

/**
 * The answers to a search: how many there are, the closest persons as rows with their faces
 * and the letters that were looked for underlined, the way to all of them, and the surnames
 * with the word in them. On a phone it is in the page, on a desktop in the popover of an
 * `rt-search-box`.
 *
 * How many there are is said aloud as it changes, so the component stays on the page while
 * somebody types. The content takes the place of the people when there are none: what to try.
 */
@Component({
  selector: 'rt-search-results',
  imports: [
    NgTemplateOutlet,
    RtSplitComponent,
    RouterLink,
    RtButtonComponent,
    RtCardComponent,
    RtIconComponent,
    RtListComponent,
    RtListRowComponent,
    RtPersonRowComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 flex-col gap-2' },
  template: `
    @if (beside()) {
      <rt-split kind="column">
        <ng-container [ngTemplateOutlet]="persons" />
        <ng-container ngProjectAs="[rtSplitSide]" [ngTemplateOutlet]="ofSurnames" />
      </rt-split>
    } @else {
      <ng-container [ngTemplateOutlet]="persons" />
      <ng-container [ngTemplateOutlet]="ofSurnames" />
    }
    <ng-template #persons>
      <div class="flex min-w-0 flex-col gap-1.5">
        <p
          class="type-label px-1 wrap-break-word text-ink-2 empty:hidden"
          role="status"
          data-testid="search.count"
        >
          {{ status() }}
        </p>
        @if (people().length > 0) {
          <rt-card padding="rows">
            <ul rt-list data-testid="search.results" [attr.aria-label]="label()">
              @for (person of people(); track person.id) {
                <li>
                  <a
                    rt-person-row
                    data-testid="people.person"
                    [routerLink]="person.link"
                    [state]="person.state"
                    [name]="person.name"
                    [face]="person.face"
                    [detail]="person.detail"
                    [branch]="person.branch"
                    [legendary]="person.legendary ?? false"
                    [found]="person.found ?? []"
                  ></a>
                </li>
              }
            </ul>
          </rt-card>
          @if (allLabel(); as words) {
            @if (allLink(); as all) {
              <a
                rt-button
                variant="text"
                class="self-start"
                data-testid="search.all"
                [routerLink]="all.link"
                [state]="all.state"
              >
                {{ words }}
                <rt-icon name="chevron-right" />
              </a>
            } @else {
              <button
                rt-button
                type="button"
                variant="text"
                class="self-start"
                data-testid="search.all"
                (click)="all.emit()"
              >
                {{ words }}
                <rt-icon name="chevron-down" />
              </button>
            }
          }
        } @else {
          <ng-content />
        }
      </div>
    </ng-template>
    <ng-template #ofSurnames>
      @if (surnames().length > 0) {
        <rt-card padding="rows" [label]="beside() ? surnamesLabel() : undefined">
          <ul rt-list [attr.aria-label]="surnamesLabel()">
            @for (one of surnames(); track one.surname) {
              <li>
                <a
                  rt-list-row
                  icon="signature"
                  data-testid="search.surnameRow"
                  [routerLink]="one.link"
                  [state]="one.state"
                  [heading]="one.surname"
                  [detail]="one.detail"
                ></a>
              </li>
            }
          </ul>
        </rt-card>
      }
    </ng-template>
  `,
})
export class RtSearchResultsComponent {
  /** What the list of people is. */
  readonly label = input.required<string>()
  readonly surnamesLabel = input<string>()
  /** "12 personas con «krell»". Empty until there is something to say. */
  readonly status = input('')
  /** The closest ones first. */
  readonly people = input.required<readonly FoundPerson[]>()
  readonly surnames = input<readonly FoundSurname[]>([])
  /** "Ver a las 12", while there are more than these. */
  readonly allLabel = input<string>()
  /** In a page: the surnames are a column of their own on a desktop, beside the people. */
  readonly beside = input(false)
  /** Where all of them are. Without it the page is told that somebody asked (`all`). */
  readonly allLink = input<AnswerLink>()
  readonly all = output<void>()
}
