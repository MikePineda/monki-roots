import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  signal,
  viewChildren,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { ApproveAssistantRequest, AssistantRequest } from '@monkiroots/shared'
import { typedTree } from '../../domain/address/typed_tree'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextFieldComponent } from '../../shared/ui/text-field/text-field.component'

/**
 * Which tree an assistant will read, and the proof that one may say so: a tree that is
 * open in this browser, or the address and the passphrase of another one. The
 * passphrase lives here and in the body of one request.
 */
@Component({
  selector: 'app-tree-proof',
  imports: [
    RtListComponent,
    RtListRowComponent,
    RtSectionComponent,
    RtStackComponent,
    RtTextFieldComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-section [heading]="'connect.tree' | transloco">
      @if (trees().length > 0) {
        <ul rt-list [attr.aria-label]="'connect.tree' | transloco">
          @for (tree of trees(); track tree.slug) {
            <li>
              <button
                rt-list-row
                type="button"
                data-testid="connect.tree"
                [heading]="tree.name"
                [detail]="'connect.unlockedHere' | transloco"
                [selected]="chosen() === tree.slug"
                (click)="chosen.set(tree.slug)"
              ></button>
            </li>
          }
          <li>
            <button
              rt-list-row
              type="button"
              data-testid="connect.otherTree"
              [heading]="'connect.otherTree' | transloco"
              [selected]="chosen() === null"
              (click)="chosen.set(null)"
            ></button>
          </li>
        </ul>
      }
      @if (chosen() === null) {
        <rt-stack gap="md">
          <rt-text-field
            data-testid="connect.address"
            autocomplete="username"
            [label]="'connect.address' | transloco"
            [hint]="'connect.addressHint' | transloco"
            [(value)]="address"
          />
          <rt-text-field
            kind="passphrase"
            data-testid="connect.passphrase"
            [label]="'unlock.passphrase' | transloco"
            [revealLabel]="'unlock.reveal' | transloco"
            [hideLabel]="'unlock.hide' | transloco"
            [(value)]="passphrase"
          />
        </rt-stack>
      }
    </rt-section>
  `,
})
export class TreeProof {
  readonly trees = input.required<AssistantRequest['trees']>()

  /** `null` for a tree that is typed. */
  protected readonly chosen = linkedSignal<string | null>(() => this.trees()[0]?.slug ?? null)
  protected readonly address = signal('')
  protected readonly passphrase = signal('')
  private readonly fields = viewChildren(RtTextFieldComponent)

  private readonly proof = computed<ApproveAssistantRequest | null>(() => {
    const chosen = this.chosen()
    if (chosen !== null) return { tree: chosen }
    const [tree, passphrase] = [typedTree(this.address()), this.passphrase()]
    return tree === '' || passphrase === '' ? null : { tree, passphrase }
  })

  /** `null` when something is missing; then the focus goes to it. */
  read(): ApproveAssistantRequest | null {
    const proof = this.proof()
    if (proof === null) {
      const [address, passphrase] = this.fields()
      const missing = typedTree(this.address()) === '' ? address : passphrase
      missing.focus()
    }
    return proof
  }
}
