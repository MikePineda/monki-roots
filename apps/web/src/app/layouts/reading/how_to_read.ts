import {
  ChangeDetectionStrategy,
  Component,
  type OnDestroy,
  type OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { PagesMet } from '../../core/reading/pages_met'
import { isDesktopWide } from '../../shared/ui/breakpoint/desktop-width'
import { RtHowToReadComponent } from '../../shared/ui/how-to-read/how-to-read.component'
import { TreeTour } from '../tour/tree_tour'

/**
 * "Cómo leer esta página". A page puts it in both of its places and it is drawn where it is
 * seen: `at="page"` on a phone, under the head of a page or under its drawing, where the first
 * visit finds it open and going back finds it as it was left; `at="side"` on a desktop, at the
 * top of the side column. A page under the tour was not visited: it is folded there, and still
 * open when somebody comes to read it.
 */
@Component({
  selector: 'app-how-to-read',
  imports: [RtHowToReadComponent, TranslocoPipe],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Where it is not drawn it takes no gap of the page either.
  host: { '[attr.hidden]': "isHere() ? null : ''" },
  template: `
    @if (isHere()) {
      <rt-how-to-read
        data-testid="howToRead"
        [heading]="'reading.title' | transloco"
        [sentences]="sentences()"
        [(open)]="open"
      />
    }
  `,
})
export class HowToRead implements OnInit, OnDestroy {
  private readonly texts = inject(PhraseTexts)
  private readonly pages = inject(PagesMet)
  private readonly router = inject(Router)
  private readonly isUnderTour = inject(TreeTour).isOn()
  protected readonly desktop = isDesktopWide()

  /** Its sentences are `reading.<page>.1` to `3`. */
  readonly page = input.required<string>()
  readonly at = input.required<'page' | 'side'>()
  readonly params = input<Record<string, string>>({})

  protected readonly isHere = computed(() => this.desktop() === (this.at() === 'side'))
  protected readonly open = signal(false)
  protected readonly sentences = computed(() =>
    [1, 2, 3].map((at) => this.texts.key(`reading.${this.page()}.${at}`, this.params()))
  )

  ngOnInit(): void {
    if (this.at() !== 'page' || this.desktop() || this.isUnderTour) return
    const isNew = this.pages.meet(this.page())
    this.open.set(isNew || (this.isGoingBack() && this.pages.wasLeftOpen(this.page())))
  }

  ngOnDestroy(): void {
    if (this.at() === 'page' && !this.isUnderTour) this.pages.leave(this.page(), this.open())
  }

  private isGoingBack(): boolean {
    const navigation = this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation()
    return navigation?.trigger === 'popstate'
  }
}
