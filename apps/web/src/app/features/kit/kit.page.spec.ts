import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { appSources } from '../../../testing/app-sources'
import { i18nTesting } from '../../../testing/i18n-testing'
import { LANGUAGES } from '../../domain/language'
import { LanguageService } from '../../core/i18n/language.service'
import { KIT_LAYOUT_PATHS } from '../../app.routes'
import KitPage from './kit.page'

/** A frame or an arrangement of a whole page: it needs the screen, so it has a page of its own. */
const LAYOUT = /^shared\/ui\/(?:app-frame|split|columns|first-visit-frame)\//

/** Every selector of the ui-kit, as its sources declare it. */
const selectors = appSources()
  .filter(({ path }) => path.startsWith('shared/ui/') && !LAYOUT.test(path))
  .flatMap(({ text }) => [...text.matchAll(/selector:\s*'([^']+)'/g)].map((match) => match[1]))
  // The frame of the page itself: the shell shows it around the kit.
  .filter((selector) => selector !== 'rt-page')

describe('KitPage', () => {
  beforeEach(() => {
    localStorage.clear()
    TestBed.configureTestingModule({ imports: [i18nTesting()], providers: [provideRouter([])] })
  })

  it('test_kit_leads_to_the_page_of_each_layout_primitive', async () => {
    const fixture = TestBed.createComponent(KitPage)
    await fixture.whenStable()
    const links = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="kit.layout"] a'),
    ].map((link) => link.getAttribute('href'))

    expect(KIT_LAYOUT_PATHS).toHaveLength(4)
    expect(links).toEqual(KIT_LAYOUT_PATHS.map((path) => `/${path}`))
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
