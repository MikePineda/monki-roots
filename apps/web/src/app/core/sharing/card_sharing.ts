import { Injectable, signal } from '@angular/core'
import type { SaidCard } from '../../domain/sharing/share_card'

/**
 * The card the reader is about to share. A button of any page opens it, and the
 * layout shows the one sheet next to the page. It lives in memory only.
 */
@Injectable({ providedIn: 'root' })
export class CardSharing {
  private readonly shown = signal<SaidCard | null>(null)
  readonly card = this.shown.asReadonly()

  open(card: SaidCard): void {
    this.shown.set(card)
  }

  close(): void {
    this.shown.set(null)
  }
}
