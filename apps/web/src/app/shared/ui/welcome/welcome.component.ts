import { ChangeDetectionStrategy, Component } from '@angular/core'

/** The places of the mark, the row of the grandparents first. */
const FACES = [
  ['bg-branch-1-soft', 'bg-branch-2-soft', 'bg-branch-3-soft', 'bg-branch-4-soft'],
  ['bg-warm-soft', 'bg-warm-soft'],
]

/**
 * The door of a tree for somebody who was sent a link: an empty album as its mark, whose tree
 * it is, one notice, the way in and what it means to take it. In an `rt-first-visit-frame`.
 *
 * ```html
 * <rt-welcome>
 *   <h1 rtWelcomeTitle>…</h1>
 *   <rt-note rtWelcomeNotice … />
 *   <button rtWelcomeWay rt-button>…</button>
 *   <rt-note rtWelcomeMore tone="plain" … />
 * </rt-welcome>
 * ```
 *
 * It is read in that order everywhere. On a desktop the mark and the notice stand at the
 * right of the title and the way in, which are the only thing to press.
 */
@Component({
  selector: 'rt-welcome',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'grid grid-cols-1 gap-4 *:min-w-0 desktop:grid-cols-[minmax(0,1fr)_minmax(0,22.5rem)] ' +
      'desktop:grid-rows-[auto_auto_1fr] desktop:gap-x-10 desktop:pt-6',
  },
  template: `
    <div
      class="flex flex-col items-center gap-3 rounded-md bg-surface-1 py-5 desktop:col-start-2 desktop:row-start-1 desktop:row-end-3"
      aria-hidden="true"
      data-part="mark"
    >
      @for (row of rows; track $index) {
        <span [class]="'flex ' + ($index === 0 ? 'gap-5' : 'gap-19')">
          @for (tint of row; track $index) {
            <span [class]="'block size-10 rounded-full ' + tint"></span>
          }
        </span>
      }
      <span
        class="block size-12 rounded-full bg-warm-soft outline-2 outline-offset-2 outline-ink-1"
      ></span>
    </div>
    <div class="flex flex-col gap-2 desktop:col-start-1 desktop:row-start-1">
      <ng-content select="[rtWelcomeTitle]" />
    </div>
    <div class="empty:hidden desktop:col-start-2 desktop:row-start-3">
      <ng-content select="[rtWelcomeNotice]" />
    </div>
    <div
      class="flex flex-col gap-3 empty:hidden desktop:col-start-1 desktop:row-start-2 desktop:max-w-(--column-max)"
    >
      <ng-content select="[rtWelcomeWay]" />
    </div>
    <div class="flex flex-col gap-3 empty:hidden desktop:col-start-1 desktop:row-start-3">
      <ng-content select="[rtWelcomeMore]" />
    </div>
  `,
})
export class RtWelcomeComponent {
  protected readonly rows = FACES
}
