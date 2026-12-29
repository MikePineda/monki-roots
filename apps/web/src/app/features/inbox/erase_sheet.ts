import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { UnfinishedWork } from '../../core/app_update/unfinished_work'
import type { RowErased } from '../../core/visitor/keeper_inbox'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtDialogComponent } from '../../shared/ui/dialog/dialog.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

/** What somebody wants to erase from the inbox. */
export interface ToErase {
  kind: 'note' | 'entry'
  id: number
  /** Whose it is, as its card says it. */
  name: string
  erase: () => Promise<RowErased>
}
type Working = 'idle' | 'working' | 'offline' | 'failed'

/**
 * "¿Borrar este aviso?": one short question, since nothing brings it back. It stays until the
 * answer comes and also when none came: nobody knows then whether it was erased, so it says
 * that and offers to try again, which is safe.
 */
@Component({
  selector: 'app-erase-sheet',
  imports: [
    RtButtonComponent,
    RtDialogComponent,
    RtNoteComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let kind = asking()?.kind ?? 'note';
    <rt-dialog
      data-testid="erase"
      [heading]="'inbox.erase.' + kind + 'Title' | transloco"
      [lead]="asking()?.name"
      [closeLabel]="'more.dismiss' | transloco"
      [closeKeyLabel]="'more.dismissKey' | transloco"
      [open]="asking() !== null"
      [busy]="working() === 'working'"
      (openChange)="close()"
    >
      <rt-stack gap="md">
        <p rtText="body">{{ 'inbox.erase.' + kind + 'Text' | transloco }}</p>
        <div aria-live="polite">
          @if (working() === 'offline' || working() === 'failed') {
            <rt-note
              icon="circle-alert"
              data-testid="erase.failed"
              [text]="'inbox.erase.' + working() | transloco"
            />
          }
        </div>
        <rt-stack gap="sm">
          <button
            rt-button
            type="button"
            variant="primary"
            data-testid="erase.confirm"
            [loading]="working() === 'working'"
            [loadingLabel]="'inbox.erase.working' | transloco"
            (click)="erase()"
          >
            {{ 'inbox.erase.confirm' | transloco }}
          </button>
          <button
            rt-button
            type="button"
            data-testid="erase.keep"
            [loading]="working() === 'working'"
            (click)="close()"
          >
            {{ 'inbox.erase.keep' | transloco }}
          </button>
        </rt-stack>
      </rt-stack>
    </rt-dialog>
  `,
})
export class EraseSheet {
  private readonly work = inject(UnfinishedWork)
  private readonly destroyed = inject(DestroyRef)

  /** What it asks about; `null` while it is closed. */
  readonly asking = input.required<ToErase | null>()
  /** Closed. `isUnsure` when it was sent and nobody knows whether it was erased. */
  readonly kept = output<{ isUnsure: boolean }>()
  /** It is no longer in the inbox. `isGone` when it was erased before, somewhere else. */
  readonly erased = output<{ isGone: boolean }>()
  /** The tree is not open to its keeper here any more. */
  readonly shut = output<void>()

  protected readonly working = linkedSignal<ToErase | null, Working>({
    source: this.asking,
    computation: () => 'idle',
  })

  protected close(): void {
    this.kept.emit({ isUnsure: this.working() !== 'idle' })
  }

  protected async erase(): Promise<void> {
    const asking = this.asking()
    if (asking === null) return
    this.working.set('working')
    const { kind } = await asking.erase().finally(this.work.begin())
    // The page was left meanwhile: nobody is there to be told.
    if (this.destroyed.destroyed) return
    if (kind === 'erased' || kind === 'gone') this.erased.emit({ isGone: kind === 'gone' })
    else this.working.set(kind === 'offline' ? 'offline' : 'failed')
    if (kind === 'locked' || kind === 'keeperOnly') this.shut.emit()
  }
}
