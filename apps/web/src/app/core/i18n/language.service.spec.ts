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
})
