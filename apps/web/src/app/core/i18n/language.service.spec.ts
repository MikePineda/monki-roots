import { TestBed } from '@angular/core/testing'
import { TranslocoService } from '@jsverse/transloco'
import { i18nTesting } from '../../../testing/i18n-testing'
import { LANGUAGE_STORAGE_KEY, LanguageService } from './language.service'

describe('LanguageService', () => {
  beforeEach(() => {
    localStorage.clear()
    TestBed.configureTestingModule({ imports: [i18nTesting()] })
  })

  it('test_spanish_is_the_default_language', () => {
    expect(TestBed.inject(LanguageService).language()).toBe('es')
    expect(TestBed.inject(TranslocoService).getActiveLang()).toBe('es')
    expect(document.documentElement.lang).toBe('es')
  })

  it('test_a_chosen_language_is_applied_and_persisted', () => {
    TestBed.inject(LanguageService).choose('en')

    expect(TestBed.inject(TranslocoService).getActiveLang()).toBe('en')
    expect(document.documentElement.lang).toBe('en')
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en')
  })

  it('test_a_stored_language_is_restored_and_an_unknown_one_ignored', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en')
    expect(TestBed.inject(LanguageService).language()).toBe('en')

    TestBed.resetTestingModule()
    TestBed.configureTestingModule({ imports: [i18nTesting()] })
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'tlh')
    expect(TestBed.inject(LanguageService).language()).toBe('es')
  })

  it('test_the_app_can_speak_of_the_tree_in_place_of_to_the_reader', () => {
    const language = TestBed.inject(LanguageService)
    const transloco = TestBed.inject(TranslocoService)
    const said: string[] = []
    transloco.selectTranslate<string>('relation.self').subscribe((text) => said.push(text))

    language.speakOfTheTree(true)
    language.speakOfTheTree(true)
    language.speakOfTheTree(false)

    // Texts that are on the screen already are said again, once for each change.
    expect(said).toEqual([
      'Eres tú. El árbol se dibuja desde aquí.',
      'El árbol se dibuja desde aquí.',
      'Eres tú. El árbol se dibuja desde aquí.',
    ])
  })
})
