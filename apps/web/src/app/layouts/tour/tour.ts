import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
import { albumFill } from '../../domain/album/album_fill'
import { familyAlbum } from '../../domain/album/family_album'
import { tourSteps, type TourStep } from '../../domain/tour/tour_steps'
import { isDesktopWide } from '../../shared/ui/breakpoint/desktop-width'
import { RtTourComponent, type TourStepWords } from '../../shared/ui/tour/tour.component'
import { viewerWords } from '../people/viewer_words'
import { tourLabels } from './tour_labels'
import { TreeTour } from './tree_tour'

/** The generations of the album, which asks the same. */
const GENERATIONS = 3

/** The tour over the pages of a tree, in words for this person on this screen. */
@Component({
  selector: 'app-tour',
  imports: [RtTourComponent],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-tour
      [shown]="tour.isOn() && steps() !== null"
      [steps]="words()"
      [labels]="labels()"
      [at]="at()"
      (atChange)="show($event)"
      (skip)="tour.skip()"
      (done)="tour.finish()"
    />
  `,
})
export class Tour {
  protected readonly tour = inject(TreeTour)
  private readonly gate = inject(TreeGate)
  private readonly texts = inject(PhraseTexts)
  private readonly isDesktop = isDesktopWide()
  private readonly viewer = viewerWords()
  private readonly fan = inject(TreeStore).ancestorFan(() => GENERATIONS)

  /**
   * `null` until the tree says who looks and whether there is anybody to touch: how many
   * steps there are is known before the first one is shown. What could not be read counts as
   * there, and its page says what happened.
   */
  private readonly told = linkedSignal<
    { steps: TourStep[]; name: string } | null,
    { steps: TourStep[]; name: string } | null
  >({
    source: () => {
      const viewer = this.viewer()
      if (viewer === null || (!this.fan.hasValue() && !this.fan.error())) return null
      const album = this.fan.hasValue() ? albumFill(familyAlbum(this.fan.value())) : 'whole'
      const { kind: who, name, givenName } = viewer
      const [isKeeper, isGuest] = [this.gate.isKeeper(), this.gate.isGuest()]
      return {
        steps: tourSteps({ who, isDesktop: this.isDesktop(), isKeeper, isGuest, album }),
        name: givenName || name,
      }
    },
    // Another answer is on its way: the step on screen stays until it is there.
    computation: (now, before) => now ?? before?.value ?? null,
  })
  protected readonly steps = computed(() => this.told()?.steps ?? null)
  protected readonly at = computed(() => {
    const at = this.steps()?.findIndex(({ id }) => id === this.tour.step()) ?? -1
    return Math.max(at, 0)
  })

  protected readonly words = computed<TourStepWords[]>(() => {
    const { steps, name } = this.told() ?? { steps: [], name: '' }
    const say = (key: string) => this.texts.key(key, { name })
    return steps.map(({ heading, sentences, piece, corners, loose }) => ({
      ...{ piece, corners, loose, heading: say(heading), sentences: sentences.map(say) },
    }))
  })
  protected readonly labels = computed(() =>
    tourLabels(
      (key, params) => this.texts.key(key, params),
      this.at() + 1,
      this.steps()?.length ?? 0
    )
  )

  protected show(at: number): void {
    const step = this.steps()?.[at]
    if (step) this.tour.show(step)
  }
}
