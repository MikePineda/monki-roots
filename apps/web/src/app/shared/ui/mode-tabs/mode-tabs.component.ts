import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  model,
} from '@angular/core'

export interface ModeTab<T extends string = string> {
  value: T
  label: string
  /** Language of the label, when it is not the page's. */
  lang?: string
}

/** Pills in one row, or in equal columns on a phone for long labels or for four of them. */
export type ModeTabColumns = 'row' | 2 | 3

const LAYOUTS: Record<ModeTabColumns, string> = {
  row: 'flex flex-wrap',
  2: 'flex flex-wrap *:grow *:basis-[calc(50%-5px)] lg:*:grow-0 lg:*:basis-auto',
  3: 'flex flex-wrap *:grow *:basis-[calc(33.33%-6px)] lg:*:grow-0 lg:*:basis-auto',
}

const TAB =
  'type-label inline-flex min-h-(--target) max-w-full cursor-pointer items-center justify-center ' +
  'rounded-full border px-4 py-1 text-center transition-colors'

const STEPS: Record<string, (at: number, count: number) => number> = {
  ArrowRight: (at, count) => (at + 1) % count,
  ArrowDown: (at, count) => (at + 1) % count,
  ArrowLeft: (at, count) => (at - 1 + count) % count,
  ArrowUp: (at, count) => (at - 1 + count) % count,
  Home: () => 0,
  End: (_, count) => count - 1,
}

/**
 * The modes of one destination, or the two tabs of a side panel, as one row of pills. The
 * chosen one is filled with ink and heavier; the others are outlined with words in the
 * accent. They are tabs: one stop for the Tab key, the arrows go from one to the next and
 * choose it. `panel` is the id of what they switch.
 *
 * In equal columns a label may break into two lines. It never shrinks, and with large text a
 * tab whose word does not fit its column takes the next line instead of splitting the word.
 */
@Component({
  selector: 'rt-mode-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
    'role': 'tablist',
    '[attr.aria-label]': 'label()',
    '[attr.data-testid]': 'testId()',
    '(keydown)': 'step($event)',
  },
  template: `
    @for (tab of tabs(); track tab.value) {
      <button
        type="button"
        role="tab"
        [class]="tab.value === value() ? chosen : idle"
        [attr.aria-selected]="tab.value === value()"
        [attr.aria-controls]="panel() ?? null"
        [attr.tabindex]="tab.value === stop() ? 0 : -1"
        [attr.lang]="tab.lang ?? null"
        [attr.data-testid]="testId() ? testId() + '.' + tab.value : null"
        (click)="value.set(tab.value)"
      >
        <span class="max-w-full wrap-break-word">{{ tab.label }}</span>
      </button>
    }
  `,
})
export class RtModeTabsComponent<T extends string = string> {
  /** What the modes are of: the name of the row. */
  readonly label = input.required<string>()
  readonly tabs = input.required<readonly ModeTab<T>[]>()
  readonly value = model.required<T>()
  readonly columns = input<ModeTabColumns>('row')
  /** The id of the element the tabs switch. */
  readonly panel = input<string>()
  /** Test id of the row; each tab adds its value: `people.mode.fan`. */
  readonly testId = input<string>()

  protected readonly chosen = `${TAB} border-ink-1 bg-ink-1 font-bold text-surface-0`
  protected readonly idle =
    `${TAB} border-hairline-strong bg-surface-1 text-accent hover:border-accent ` +
    'hover:bg-accent-soft hover:text-accent-hover active:text-accent-pressed'
  protected readonly classes = computed(() => `${LAYOUTS[this.columns()]} gap-2`)
  /** Where the Tab key stops: the chosen tab, or the first one while none is. */
  protected readonly stop = computed(() => {
    const values = this.tabs().map((tab) => tab.value)
    return values.includes(this.value()) ? this.value() : values[0]
  })

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement

  protected step(event: KeyboardEvent): void {
    const next = STEPS[event.key]
    const tabs = this.tabs()
    if (!next || tabs.length === 0) return
    event.preventDefault()
    const at = next(
      tabs.findIndex((tab) => tab.value === this.stop()),
      tabs.length
    )
    this.value.set(tabs[at].value)
    this.host.querySelectorAll<HTMLElement>('[role="tab"]')[at]?.focus()
  }
}
