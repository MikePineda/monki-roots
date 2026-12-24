import {
  DOCUMENT,
  DestroyRef,
  Injectable,
  Injector,
  afterNextRender,
  inject,
  signal,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { NavigationEnd, Router } from '@angular/router'
import { SwUpdate } from '@angular/service-worker'
import { KeptPlace } from '../navigation/kept_place'
import { AdoptedBuilds } from './adopted_builds'
import { BuildLookout } from './build_lookout'
import { PAGE_RELOAD } from './page_reload'
import { UnfinishedWork } from './unfinished_work'
import { UntouchedPage } from './untouched_page'

export type NewBuildStatus =
  | 'none'
  /** Downloaded: the next page load brings it. */
  | 'ready'
  /** Parts of the build in use are gone, and only another page load brings a whole one. */
  | 'broken'

/**
 * Brings an open app to the build of the last deploy, at a moment when that costs
 * the person nothing: at once on a page they have not touched, else at the next
 * move to another screen or when the tab is hidden, whichever comes first. Until
 * then the layouts say so (`status`) and offer to do it now (`take`).
 *
 * `AppUpdater` is for the other case, a copy too old for what the server sends.
 */
@Injectable({ providedIn: 'root' })
export class NewBuild {
  private readonly worker = inject(SwUpdate, { optional: true })
  private readonly router = inject(Router)
  private readonly document = inject(DOCUMENT)
  private readonly destroyRef = inject(DestroyRef)
  private readonly injector = inject(Injector)
  private readonly lookout = inject(BuildLookout)
  private readonly page = inject(UntouchedPage)
  private readonly work = inject(UnfinishedWork)
  private readonly adopted = inject(AdoptedBuilds)
  private readonly place = inject(KeptPlace)
  private readonly reloadPage = inject(PAGE_RELOAD)

  private readonly current = signal<NewBuildStatus>('none')
  /** The hash of the build that waits for its moment. */
  private waiting: string | null = null

  readonly status = this.current.asReadonly()

  /** Once, as the app starts. Without a service worker it does nothing. */
  watch(): void {
    const { worker } = this
    if (!worker?.isEnabled) return
    this.page.start()
    worker.versionUpdates.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (event.type === 'VERSION_READY') this.arrived(event.latestVersion.hash)
    })
    worker.unrecoverable
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.current.set('broken'))
    this.watchMoves()
    this.watchHiding()
    this.lookout.start()
  }

  /** The person asked for it, so nothing holds it back. */
  take(): void {
    if (this.waiting !== null) this.adopted.remember(this.waiting)
    this.place.keep()
    this.reloadPage()
  }

  private arrived(hash: string): void {
    // One that did not take is not offered either: it would be the same again.
    if (!this.adopted.isNew(hash)) return
    this.waiting = hash
    if (this.current() === 'none') this.current.set('ready')
    if (this.page.isUntouched() || this.isHidden()) this.adoptInPlace()
  }

  /**
   * The move ends first, so the address is the one of the new screen, redirects
   * included, and the history has its entry. Going back is no such move: it brings
   * somebody to the place and the text they left, which a page load would lose.
   */
  private watchMoves(): void {
    let from: string | null = null
    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return
      const isMove = from !== null && from !== this.path()
      from = this.path()
      if (!isMove || this.waiting === null) return
      if (this.router.lastSuccessfulNavigation()?.trigger !== 'imperative') return
      // Once the new screen is drawn: the sheet that led here is closed by then, and a
      // field that came with a text has it.
      afterNextRender({ read: () => this.adopt() }, { injector: this.injector })
    })
  }

  private watchHiding(): void {
    const hidden = () => {
      if (this.isHidden()) this.adoptInPlace()
    }
    this.document.addEventListener('visibilitychange', hidden)
    this.destroyRef.onDestroy(() => this.document.removeEventListener('visibilitychange', hidden))
  }

  private adoptInPlace(): void {
    this.adopt(() => this.place.keep())
  }

  private adopt(before: () => void = () => undefined): void {
    if (this.waiting === null || this.work.isAny()) return
    if (!this.adopted.remember(this.waiting)) return
    before()
    this.reloadPage()
  }

  private path(): string {
    return this.router.url.split(/[?#]/)[0]
  }

  private isHidden(): boolean {
    return this.document.visibilityState === 'hidden'
  }
}
