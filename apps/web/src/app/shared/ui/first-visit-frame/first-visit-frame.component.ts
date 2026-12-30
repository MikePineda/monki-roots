import { NgTemplateOutlet } from '@angular/common'
import { ChangeDetectionStrategy, Component, computed, contentChild } from '@angular/core'
import { isDesktopWide } from '../breakpoint/desktop-width'
import { NEWS_PLACE } from '../news/news-place'
import { RtFirstVisitLanguageDirective } from './first-visit-language.directive'

/**
 * The frame before the app, for the door and every question of the first visit: no
 * navigation and no top line, and one centred column, as wide as a phone's below a desktop
 * and wider from there on.
 *
 * - the question and its answers, in the one `<main>`.
 * - `rtFirstVisitName`: the name of the tree, at the top left of a desktop. A phone has no
 *   banner: where it names the tree, the page itself does.
 * - `<ng-template rtFirstVisitLanguage>`: the language, at the foot of a phone and at the
 *   top right of a desktop. It is drawn once, where it is seen, and not moved with CSS: a
 *   reader and the Tab key meet it after the page on a phone and before it on a desktop.
 * - `rtFirstVisitNews`: an `rt-news` at the foot of the window, for a page in this frame that
 *   is no question. It is in the flow, so the page ends above it.
 */
@Component({
  selector: 'rt-first-visit-frame',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'flex min-h-dvh w-full flex-col pt-[env(safe-area-inset-top)] ' +
      'pr-[max(--spacing(4),env(safe-area-inset-right))] pl-[max(--spacing(4),env(safe-area-inset-left))] ' +
      'desktop:pr-(--page-pad-desktop) desktop:pl-(--page-pad-desktop)',
  },
  template: `
    <header class="flex items-start gap-6 pt-6 pb-4 max-desktop:hidden">
      <ng-content select="[rtFirstVisitName]" />
      @if (desktop() && language(); as words) {
        <div class="ml-auto" data-region="language">
          <ng-container [ngTemplateOutlet]="words" />
        </div>
      }
    </header>
    <main
      class="mx-auto w-full max-w-(--column-max) flex-1 pt-4 pb-6 desktop:max-w-(--first-visit-max) desktop:pt-0"
    >
      <ng-content />
    </main>
    @if (!desktop() && language(); as words) {
      <footer
        class="mx-auto flex w-full max-w-(--column-max) justify-center pb-[max(--spacing(4),env(safe-area-inset-bottom))]"
        data-region="language"
      >
        <ng-container [ngTemplateOutlet]="words" />
      </footer>
    }
    <div
      class="pointer-events-none sticky bottom-0 z-10 has-[rt-news]:pb-[env(safe-area-inset-bottom)]"
    >
      <div [class]="newsPlace"><ng-content select="[rtFirstVisitNews]" /></div>
    </div>
  `,
})
export class RtFirstVisitFrameComponent {
  protected readonly newsPlace = NEWS_PLACE
  protected readonly desktop = isDesktopWide()
  private readonly given = contentChild(RtFirstVisitLanguageDirective)
  protected readonly language = computed(() => this.given()?.words)
}
