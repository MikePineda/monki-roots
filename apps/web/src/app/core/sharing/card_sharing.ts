import { Injectable, computed, signal } from '@angular/core'
import type { SaidCard } from '../../domain/sharing/share_card'

/**
 * The card the reader is about to share, or a set of them. A button of any page opens it,
 * and the layout shows the one sheet next to the page. It lives in memory only.
 */
@Injectable({ providedIn: 'root' })
export class CardSharing {
  private readonly shown = signal<readonly SaidCard[]>([])
  readonly cards = this.shown.asReadonly()
  /** The first one; `null` when nothing is being shared. */
  readonly card = computed(() => this.shown().at(0) ?? null)

  open(...cards: SaidCard[]): void {
    this.shown.set(cards)
  }

  close(): void {
    this.shown.set([])
  }
}
