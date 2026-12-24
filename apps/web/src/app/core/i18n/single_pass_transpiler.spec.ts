import { TestBed } from '@angular/core/testing'
import { TRANSLOCO_TRANSPILER, TranslocoService } from '@jsverse/transloco'
import { cpuMsInTurns } from '@monkiroots/shared/testing'
import { i18nTesting } from '../../../testing/i18n-testing'
import { provideI18n } from './i18n.providers'
import { SinglePassTranspiler } from './single_pass_transpiler'

describe('SinglePassTranspiler', () => {
  const translate = (key: string, params = {}) =>
    TestBed.inject(TranslocoService).translate<string>(key, params, 'es')

  beforeEach(() => TestBed.configureTestingModule({ imports: [i18nTesting()] }))

  it.each([
    'x{{ foo }}y',
    '{{ more.close }}',
    '{{text}}',
    'a{{text}}',
    '{{name}}',
    '{{{{text}}}}',
    '{{ {{text}} }}',
    '{{text',
    'text}}',
    '}}{{',
    '$& $1 $$ $`',
  ])('test_a_value_with_braces_is_shown_as_typed: %s', (text) => {
    const [before, after] = translate('search.noneTitle', { text: '|' }).split('|')

    expect(translate('search.noneTitle', { text })).toBe(before + text + after)
  })

  it('test_a_value_with_braces_is_shown_as_typed: a very long one', () => {
    const text = '{'.repeat(50_000) + '}'.repeat(50_000)
    translate('search.noneTitle')
    let shown = ''
    const { braces } = cpuMsInTurns(5, () => ({
      braces: () => (shown = translate('search.noneTitle', { text })),
    }))

    expect(shown.includes(text)).toBe(true)
    expect(braces[0], `rounds of ${braces.map(Math.round).join(', ')} ms`).toBeLessThanOrEqual(200)
  })

  it('test_a_blank_without_a_value_stays_empty', () => {
    const empty = translate('search.noneTitle', { text: '' })

    expect(translate('search.noneTitle')).toBe(empty)
    expect(translate('search.noneTitle', { text: undefined })).toBe(empty)
    expect(translate('search.noneTitle', { text: 7 })).toContain('7')
  })

  it('test_the_app_and_the_tests_fill_blanks_in_the_same_way', () => {
    expect(TestBed.inject(TRANSLOCO_TRANSPILER)).toBeInstanceOf(SinglePassTranspiler)

    TestBed.resetTestingModule()
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('{}'))
    TestBed.configureTestingModule({ providers: [provideI18n()] })
    expect(TestBed.inject(TRANSLOCO_TRANSPILER)).toBeInstanceOf(SinglePassTranspiler)
    vi.restoreAllMocks()
  })
})
