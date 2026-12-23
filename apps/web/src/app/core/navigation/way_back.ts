import { Location } from '@angular/common'
import { Injectable, inject } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { NavigationEnd, NavigationStart, Router } from '@angular/router'

/**
 * "Back" inside a page. It goes where the back button of the browser would,
 * unless that leaves the app: somebody who opened a link goes to `fallback`.
 */
@Injectable({ providedIn: 'root' })
export class WayBack {
  private readonly router = inject(Router)
  private readonly location = inject(Location)

  /** How many pages of the app are behind each navigation, by its id. */
  private readonly depths = new Map<number, number>()
  private restored: number | null = null
  private depth = 0

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.restored = event.restoredState?.navigationId ?? null
      }
      if (event instanceof NavigationEnd) this.arrived(event.id)
    })
  }

  go(fallback: string): void {
    if (this.depth > 0) this.location.back()
    else void this.router.navigateByUrl(fallback, { replaceUrl: true })
  }

  private arrived(id: number): void {
    const navigation = this.router.lastSuccessfulNavigation()
    if (this.restored !== null) this.depth = this.depths.get(this.restored) ?? 0
    // The first page has nothing behind, and one that replaces another adds nothing.
    else if (navigation?.previousNavigation && !navigation.extras.replaceUrl) this.depth++
    this.depths.set(id, this.depth)
  }
}
