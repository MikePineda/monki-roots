import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PortraitStore } from '../../core/portrait/portrait.store'
import type { FanText } from '../../domain/fan/fan_colouring'
import type { FanPlace } from '../../domain/fan/fan_places'
import { CENTRE, stepFrom, type FanStep } from '../../domain/fan/fan_position'
import { uniqueGrandparent } from '../../domain/fan/unique_grandparent'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import { kinshipSentence } from '../../domain/tree/kinship_phrase'
import { personYears } from '../../domain/tree/person_line'
import { writtenPlacePhrase } from '../../domain/tree/written_place'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtFanPanelComponent } from '../../shared/ui/fan/fan-panel.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { FanTexts } from './fan_texts'
import { isDeviceOnly } from '../../domain/tree/device_only_person'
import type { ViewerSides } from '../../domain/tree/branch_words'

/** The selected ancestor, the steps to their relatives and the ways on. */
@Component({
  selector: 'app-fan-selection',
  imports: [RouterLink, RtButtonComponent, RtFanPanelComponent, RtIconComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-fan-panel
      data-testid="fan.panel"
      [label]="'fan.selected' | transloco"
      [closeLabel]="'more.dismiss' | transloco"
      [name]="texts.name(place().person)"
      [lines]="lines()"
      [branch]="slot()"
      [legendary]="legendary()"
      [portrait]="portraits.of(place().person.id)"
      (dismiss)="dismiss.emit()"
    >
      @for (step of steps(); track step.id) {
        <button
          rt-button
          rtFanStep
          type="button"
          variant="step"
          [attr.data-testid]="'fan.step.' + step.id"
          [disabled]="step.disabled"
          (click)="walk.emit(step.id)"
        >
          <rt-icon [name]="step.id === 'child' ? 'arrow-down' : 'arrow-up'" />
          {{ step.label | transloco }}
        </button>
      }
      <!-- Whoever exists on this device only has no page, and no fan starts from them. -->
      @if (link(); as link) {
        <a rt-button variant="primary" data-testid="fan.person" [routerLink]="link">{{
          'fan.seePerson' | transloco
        }}</a>
      }
      @if (place().position !== centre && link() !== null) {
        <button
          rt-button
          type="button"
          variant="step"
          data-testid="fan.recentre"
          (click)="recentre.emit()"
        >
          {{ 'fan.fromHere' | transloco }}
        </button>
      }
    </rt-fan-panel>
  `,
})
export class FanSelection {
  protected readonly texts = inject(FanTexts)
  protected readonly portraits = inject(PortraitStore)

  readonly place = input.required<FanPlace>()
  /** All the known places, by position. */
  readonly places = input.required<ReadonlyMap<number, FanPlace>>()
  readonly viewerId = input.required<string | null>()
  /** What the colour says about them, with its name; nothing when the marker already does. */
  readonly value = input.required<{ name: FanText; text: FanText } | null>()
  /** Of the viewer, whom the sentence of the relationship speaks to. */
  readonly sides = input<ViewerSides>('recorded')
  /** `null` for whoever has no page. */
  readonly link = input.required<string | null>()

  readonly walk = output<FanStep>()
  readonly recentre = output<void>()
  readonly dismiss = output<void>()

  protected readonly centre = CENTRE
  protected readonly legendary = computed(() => this.place().person.reliability === 'legendary')
  private readonly branch = computed(() => uniqueGrandparent(this.place().person.kinship.value))
  /** The colour of the viewer's own grandparent, so only while the fan is theirs. */
  protected readonly slot = computed(() => {
    const isTheirs = this.places().get(CENTRE)?.person.id === this.viewerId()
    const branch = this.branch()
    return isTheirs && branch ? GRANDPARENT_SLOTS[branch] : null
  })

  protected readonly lines = computed(() => {
    const { person, repeated } = this.place()
    const { texts } = this
    const language = texts.language()
    const place = writtenPlacePhrase(person.birthPlace, language)
    const known = [...personYears(person, language), ...(place === null ? [] : [place])]
      .map((text) => texts.say(text))
      .join(' · ')
    const relation = kinshipSentence(
      person.kinship,
      { branch: this.branch(), legendary: this.legendary(), sides: this.sides() },
      language
    )
    const value = this.value()
    return [
      known,
      texts.say(relation),
      person.living && !isDeviceOnly(person.id)
        ? texts.key('person.livingHidden')
        : value &&
          texts.key('fan.valueOf', { name: texts.say(value.name), value: texts.say(value.text) }),
      repeated ? texts.key('fan.repeated') : '',
    ].filter((line) => !!line) as string[]
  })

  protected readonly steps = computed(() => {
    const { position } = this.place()
    const places = this.places()
    const child = places.get(stepFrom(position, 'child', (at) => places.has(at)) ?? 0)?.person
    const childLabel =
      child?.id === this.viewerId() && child !== undefined
        ? 'fan.you'
        : `fan.step.child.${child?.gender ?? 'unknown'}`
    return (['child', 'father', 'mother'] as const).map((id) => ({
      id,
      label: id === 'child' ? childLabel : `fan.step.${id}`,
      disabled: stepFrom(position, id, (at) => places.has(at)) === null,
    }))
  })
}
