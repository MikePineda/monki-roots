import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { personPath } from '../../domain/address/person_path'
import type { StarView } from '../../domain/sky/viewer_sky'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import { kinshipSentence } from '../../domain/tree/kinship_phrase'
import { personYears } from '../../domain/tree/person_line'
import { writtenPlacePhrase } from '../../domain/tree/written_place'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtFanPanelComponent } from '../../shared/ui/fan/fan-panel.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { SkyTexts } from './sky_texts'
import { isDeviceOnly } from '../../domain/tree/device_only_person'
import { TreeStore } from '../../core/tree/tree.store'

/** Who the selected star is, the steps to the stars beside it and the way to their page. */
@Component({
  selector: 'app-star-selection',
  imports: [RouterLink, RtButtonComponent, RtFanPanelComponent, RtIconComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-fan-panel
      data-testid="sky.panel"
      [label]="'fan.selected' | transloco"
      [closeLabel]="'more.dismiss' | transloco"
      [name]="texts.person(star().person)"
      [lines]="lines()"
      [branch]="slot()"
      [legendary]="legendary()"
      (dismiss)="dismiss.emit()"
    >
      @for (step of steps(); track step.id) {
        <button
          rt-button
          rtFanStep
          type="button"
          variant="step"
          [attr.data-testid]="'sky.step.' + step.id"
          [disabled]="step.star < 0"
          (click)="walk.emit(step.star)"
        >
          <rt-icon [name]="step.id === 'child' ? 'arrow-down' : 'arrow-up'" />
          {{ step.label | transloco }}
        </button>
      }
      <!-- Whoever exists on this device only has no page. -->
      @if (link(); as link) {
        <a rt-button variant="primary" data-testid="sky.person" [routerLink]="link">{{
          'fan.seePerson' | transloco
        }}</a>
      }
    </rt-fan-panel>
  `,
})
export class StarSelection {
  protected readonly texts = inject(SkyTexts)
  private readonly store = inject(TreeStore)

  readonly star = input.required<StarView>()
  readonly slug = input.required<string>()

  /** To another star. */
  readonly walk = output<number>()
  readonly dismiss = output<void>()

  protected readonly link = computed(() => personPath(this.slug(), this.star().person.id))
  protected readonly legendary = computed(() => {
    const { reliability, living } = this.star().person
    return reliability === 'legendary' && !living
  })
  protected readonly slot = computed(() => {
    const { branch } = this.star()
    return branch && GRANDPARENT_SLOTS[branch]
  })

  protected readonly lines = computed(() => {
    const { person, branch, severalPaths } = this.star()
    const { phrases } = this.texts
    const language = phrases.language()
    const place = writtenPlacePhrase(person.birthPlace, language)
    const known = [...personYears(person, language), ...(place === null ? [] : [place])]
    return [
      known.map((text) => phrases.say(text)).join(' · '),
      phrases.say(
        kinshipSentence(
          person.kinship,
          { branch, legendary: this.legendary(), sides: this.store.viewerSides() },
          language
        )
      ),
      person.living && !isDeviceOnly(person.id) ? this.texts.key('person.livingHidden') : '',
      severalPaths ? this.texts.key('sky.repeated') : '',
    ].filter((line) => line !== '')
  })

  protected readonly steps = computed(() => {
    const { child, father, mother } = this.star()
    return [
      { id: 'child', star: child, label: child === 0 ? 'fan.you' : 'sky.towardsYou' },
      { id: 'father', star: father, label: 'fan.step.father' },
      { id: 'mother', star: mother, label: 'fan.step.mother' },
    ]
  })
}
