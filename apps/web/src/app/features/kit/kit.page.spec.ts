import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { appSources } from '../../../testing/app-sources'
import { i18nTesting } from '../../../testing/i18n-testing'
import { LANGUAGES } from '../../domain/language'
import { LanguageService } from '../../core/i18n/language.service'
import KitPage from './kit.page'

/** Every selector of the ui-kit, as its sources declare it. */
const selectors = appSources()
  .filter(({ path }) => path.startsWith('shared/ui/'))
  .flatMap(({ text }) => [...text.matchAll(/selector:\s*'([^']+)'/g)].map((match) => match[1]))
  // The frame of the page itself: the shell shows it around the kit.
  .filter((selector) => selector !== 'rt-page')

describe('KitPage', () => {
  beforeEach(() => {
    localStorage.clear()
    TestBed.configureTestingModule({ imports: [i18nTesting()], providers: [provideRouter([])] })
  })

  it.each(LANGUAGES)('test_kit_shows_every_component_in_both_themes: %s', async (language) => {
    TestBed.inject(LanguageService).choose(language)
    const fixture = TestBed.createComponent(KitPage)
    await fixture.whenStable()
    const frames = ['light', 'dark'].map((theme) =>
      (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="kit.${theme}"]`)
    )

    expect(selectors.length).toBeGreaterThan(12)
    for (const frame of frames) {
      expect(
        selectors.filter((selector) => !frame?.parentElement?.querySelector(selector))
      ).toEqual([])
    }
  })
})
