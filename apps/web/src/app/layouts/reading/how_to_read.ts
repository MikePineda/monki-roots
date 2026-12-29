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

/**
 * "Cómo leer esta página". A page puts it in both of its places, under its head and at the
 * top of its side column, and it is drawn where it is seen: `at="page"` on a phone, where
 * the first visit finds it open and going back finds it as it was left, and `at="side"` on a desktop.
 */
@Component({
  selector: 'app-how-to-read',
  imports: [RtHowToReadComponent, TranslocoPipe],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (desktop() === (at() === 'side')) {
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
  protected readonly desktop = isDesktopWide()

  /** Its sentences are `reading.<page>.1` to `3`. */
  readonly page = input.required<string>()
  readonly at = input.required<'page' | 'side'>()
  readonly params = input<Record<string, string>>({})

  protected readonly open = signal(false)
  protected readonly sentences = computed(() =>
    [1, 2, 3].map((at) => this.texts.key(`reading.${this.page()}.${at}`, this.params()))
  )

  ngOnInit(): void {
    if (this.at() !== 'page' || this.desktop()) return
    const isNew = this.pages.meet(this.page())
    this.open.set(isNew || (this.isGoingBack() && this.pages.wasLeftOpen(this.page())))
  }

  ngOnDestroy(): void {
    if (this.at() === 'page') this.pages.leave(this.page(), this.open())
  }

  private isGoingBack(): boolean {
    const navigation = this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation()
    return navigation?.trigger === 'popstate'
  }
}
