import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { numberText } from '../../domain/number_text'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import type { PagedRows } from './paged_rows'

/**
 * Around either list of the inbox: loading, no connection, a failure, and once it was read
 * the list itself (the content), with the way to the rest of it. A list with nothing in it
 * shows what stands in `[inboxEmpty]`.
 */
@Component({
  selector: 'app-inbox-rows',
  imports: [
    RtButtonComponent,
    RtEmptyStateComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="md">
      <div aria-live="polite">
        @if (rows().state() === 'listed' && rows().problem(); as problem) {
          <rt-note
            icon="circle-alert"
            data-testid="inbox.stale"
            [text]="'inbox.stale.' + problem | transloco"
          />
        }
      </div>
      @switch (rows().state()) {
        @case ('loading') {
          <rt-loading-state data-testid="inbox.loading" [label]="'inbox.loading' | transloco" />
        }
        @case ('listed') {
          @if (rows().rows().length === 0) {
            <ng-content select="[inboxEmpty]" />
          } @else {
            <ng-content />
          }
          @if (rows().hasMore()) {
            <rt-stack gap="sm">
              <p rtText="caption" rtTextTone="secondary" data-testid="inbox.shown">{{ shown() }}</p>
              <button
                rt-button
                type="button"
                data-testid="inbox.more"
                [loading]="rows().isAdding()"
                [loadingLabel]="'inbox.moreLoading' | transloco"
                (click)="more.emit()"
              >
                {{ 'inbox.more' | transloco }}
              </button>
            </rt-stack>
          }
        }
        @default {
          <rt-empty-state
            data-testid="inbox.unread"
            icon="circle-alert"
            [heading]="'inbox.' + rows().state() + 'Title' | transloco"
            [text]="'inbox.' + rows().state() + 'Text' | transloco"
          >
            <button rt-button type="button" data-testid="inbox.again" (click)="again.emit()">
              {{ 'inbox.again' | transloco }}
            </button>
          </rt-empty-state>
        }
      }
    </rt-stack>
  `,
})
export class InboxRows {
  private readonly texts = inject(PhraseTexts)

  readonly rows = input.required<PagedRows<{ id: number }>>()
  readonly more = output<void>()
  readonly again = output<void>()

  protected readonly shown = computed(() => {
    const say = (count: number) => numberText(count, this.texts.language())
    const rows = this.rows()
    return this.texts.key('inbox.shown', {
      shown: say(rows.rows().length),
      total: say(rows.count()),
    })
  })
}
