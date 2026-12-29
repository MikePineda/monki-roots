import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  afterNextRender,
  inject,
  input,
  signal,
} from '@angular/core'
import { StageEntry } from './stage-entry'

/**
 * Around a drawing that one moves and enlarges, so that it can take the whole screen. In
 * that mode the drawing covers the page and everything else is hidden from the eye, the
 * keyboard and screen readers (`styles.css`), so the drawing itself is never taken out of the
 * page and keeps what it shows. An `rt-person-peek`, an `rt-place-peek` and an open `rt-sheet` stay over it.
 *
 * Where the browser can give a page the real full screen it is asked for it, and both always
 * end together. Where it cannot, or does not want to, the mode is complete without it. Escape and
 * "back" leave it. The drawing puts the button in its place: `rt-stage-toggle`.
 */
@Component({
  selector: 'rt-stage-frame',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [StageEntry],
  host: { 'class': 'contents', '[attr.data-whole]': 'isWhole() ? "" : null' },
  template: `<ng-content />`,
})
export class RtStageFrameComponent {
  readonly enterLabel = input.required<string>()
  readonly leaveLabel = input.required<string>()

  private readonly document = inject(DOCUMENT)
  private readonly entry = inject(StageEntry)
  private readonly whole = signal(false)
  /** The drawing has the whole screen. */
  readonly isWhole = this.whole.asReadonly()
  /**
   * What stands over the foot of the drawing: the `rt-person-peek` or the `rt-place-peek` of
   * what somebody chose in it. The drawing keeps what it shows clear of it.
   */
  readonly standing = signal<HTMLElement | null>(null)
  /** The browser gave the real full screen to this mode. */
  private isReal = false

  constructor() {
    const { document } = this
    const onKey = (event: KeyboardEvent) => {
      // A sheet over the drawing closes first.
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) this.leave()
    }
    const onChange = () => {
      const wasReal = this.isReal
      this.isReal = document.fullscreenElement !== null && this.whole()
      // The browser has a way out of its own.
      if (wasReal && document.fullscreenElement === null && this.whole()) {
        this.end()
        this.entry.leaveUnlessGoingBack()
      }
    }
    document.addEventListener('keydown', onKey, { capture: true })
    document.addEventListener('fullscreenchange', onChange)
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('keydown', onKey, { capture: true })
      document.removeEventListener('fullscreenchange', onChange)
      this.whole.set(false)
      this.leaveReal()
    })
    afterNextRender(() => this.entry.tidy())
  }

  enter(): void {
    if (this.whole()) return
    this.whole.set(true)
    this.entry.enter(() => this.end())
    void this.enterReal()
  }

  leave(): void {
    if (!this.whole()) return
    this.end()
    this.entry.leave()
  }

  private end(): void {
    this.whole.set(false)
    this.leaveReal()
  }

  /** The whole document: a sheet over the drawing has to be on the screen as well. */
  private async enterReal(): Promise<void> {
    const root = this.document.documentElement
    try {
      await root.requestFullscreen?.({ navigationUI: 'hide' })
    } catch {
      // Refused: the mode does without.
    }
    // The answer can come when nobody wants it any more.
    if (!this.whole() && this.document.fullscreenElement === root) this.exitReal()
  }

  private leaveReal(): void {
    if (this.isReal) this.exitReal()
    this.isReal = false
  }

  private exitReal(): void {
    this.document.exitFullscreen().catch(() => undefined)
  }
}
