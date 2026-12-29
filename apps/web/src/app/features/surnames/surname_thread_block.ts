import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TreeStore } from '../../core/tree/tree.store'
import type { SurnameThreadView } from '../../core/tree/tree_view_models'
import { personPath } from '../../domain/address/person_path'
import { yearText } from '../../domain/year_text'
import { RtDisclosureComponent } from '../../shared/ui/disclosure/disclosure.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtBranchMarkerComponent } from '../../shared/ui/branch/branch-marker.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { SurnameTexts } from './surname_texts'

/** One surname, from father to father: how far it goes, how it was written and why it stops. */
@Component({
  selector: 'app-surname-thread-block',
  imports: [
    RouterLink,
    RtBranchMarkerComponent,
    RtDisclosureComponent,
    RtListComponent,
    RtListRowComponent,
    RtStackComponent,
    RtTextDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      <rt-stack gap="none">
        <rt-stack direction="row" gap="sm">
          @if (branch(); as branch) {
            <rt-branch-marker [slot]="branch.slot" />
          }
          <p rtText="label" data-testid="surnames.threadOwner">{{ owner() }}</p>
        </rt-stack>
        @if (thread().surname; as surname) {
          <h3 rtText="title">{{ surname }}</h3>
        }
      </rt-stack>
      <p rtText="body" data-testid="surnames.threadReach">{{ reach() }}</p>
      @if (spellings(); as spellings) {
        <p rtText="label">{{ spellings }}</p>
      }
      @if (stop(); as stop) {
        <p rtText="body" rtTextTone="secondary" data-testid="surnames.threadStop">{{ stop }}</p>
      }
      @if (steps().length > 0) {
        <button
          rt-disclosure
          type="button"
          data-testid="surnames.chain"
          [heading]="chain()"
          [expanded]="isOpen()"
          (click)="isOpen.set(!isOpen())"
        ></button>
        @if (isOpen()) {
          <ol rt-list [attr.aria-label]="chainLabel()">
            @for (step of steps(); track step.id) {
              <li>
                <a
                  rt-list-row
                  kind="person"
                  data-testid="surnames.chainPerson"
                  [routerLink]="step.link"
                  [heading]="step.name"
                  [detail]="step.detail"
                  [legendary]="step.legendary"
                ></a>
              </li>
            }
          </ol>
        }
      }
    </rt-stack>
  `,
})
export class SurnameThreadBlock {
  private readonly store = inject(TreeStore)
  private readonly texts = inject(SurnameTexts)

  readonly thread = input.required<SurnameThreadView>()

  protected readonly isOpen = signal(false)

  protected readonly branch = computed(() => {
    const { owner } = this.thread()
    return owner === 'viewer' ? undefined : this.texts.branch(owner)
  })
  protected readonly owner = computed(() => {
    const { owner } = this.thread()
    if (owner === 'viewer') return this.texts.key('surnames.threads.owner.viewer')
    const word = this.texts.word(owner)
    const said = this.texts.key(`surnames.threads.owner.${word}`)
    const name = this.texts.grandparent(owner)
    // Without a given name it would say the relation twice.
    return name === this.texts.key(`cover.grandparent.${word}`) ? said : `${said}, ${name}`
  })
  protected readonly reach = computed(() => {
    const { missing, steps, earliestYear, isLastDated } = this.thread()
    if (missing !== null) return this.texts.key(`surnames.threads.missing.${missing}`)
    if (earliestYear === null) return this.texts.counted('surnames.threads.undated', steps.length)
    return this.texts.counted(
      `surnames.threads.${!isLastDated ? 'partlyDated' : earliestYear.event === 'death' ? 'datedByDeath' : 'dated'}`,
      steps.length,
      { year: yearText(earliestYear, this.texts.phrases.language()) }
    )
  })
  protected readonly spellings = computed(() => {
    const others = this.thread().spellings.slice(1)
    return others.length === 0
      ? null
      : this.texts.key('surnames.threads.spellings', { list: others.join(', ') })
  })
  protected readonly stop = computed(() => {
    const { stop, steps } = this.thread()
    const last = steps.at(-1)
    if (stop === null || last === undefined) return null
    const { reason, father, surname } = stop
    return this.texts.key(`surnames.threads.stop.${reason}`, {
      name: this.texts.person(last),
      ...(father && { father: this.texts.person(father) }),
      ...(surname !== null && { surname }),
    })
  })
  protected readonly chain = computed(() =>
    this.texts.counted('surnames.threads.chain', this.steps().length)
  )
  protected readonly chainLabel = computed(() =>
    this.texts.key('surnames.threads.chainLabel', { surname: this.thread().surname ?? '' })
  )
  protected readonly steps = computed(() =>
    this.thread().steps.map((step) => ({
      id: step.id,
      name: this.texts.person(step),
      detail: this.texts.details(step).join(' · '),
      legendary: step.legendary,
      link: personPath(this.store.slug() ?? '', step.id),
    }))
  )
}
