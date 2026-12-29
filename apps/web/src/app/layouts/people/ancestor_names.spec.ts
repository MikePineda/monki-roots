import { TestBed } from '@angular/core/testing'
import { i18nTesting } from '../../../testing/i18n-testing'
import { LanguageService } from '../../core/i18n/language.service'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { ancestorNames } from './ancestor_names'

describe('the persons of the tree that a viewer it does not have descends from, in a sentence', () => {
  const texts = () => {
    TestBed.configureTestingModule({ imports: [i18nTesting()], providers: [PhraseTexts] })
    return TestBed.inject(PhraseTexts)
  }
  const person = (name: string, living = false) => ({ name, living })

  // The language somebody chose is kept by the browser.
  beforeEach(() => localStorage.clear())

  it('test_a_viewer_of_the_tree_has_none', () => {
    expect(ancestorNames([], texts())).toBeNull()
  })

  it('test_one_is_named_alone_and_two_are_named_together', () => {
    const say = texts()

    expect(ancestorNames([person('Íñigo Glimworth')], say)).toBe('Íñigo Glimworth')
    expect(ancestorNames([person('Íñigo Glimworth'), person('Brisella Skrindle')], say)).toBe(
      'Íñigo Glimworth y de Brisella Skrindle'
    )
    TestBed.inject(LanguageService).choose('en')
    expect(ancestorNames([person('Íñigo Glimworth'), person('Brisella Skrindle')], say)).toBe(
      'Íñigo Glimworth and Brisella Skrindle'
    )
  })

  it('test_a_hidden_name_stays_hidden_and_somebody_who_died_without_one_is_not_called_living', () => {
    const say = texts()

    expect(ancestorNames([person(' ', true)], say)).toBe('un familiar vivo')
    expect(ancestorNames([person('Íñigo Glimworth'), person('', false)], say)).toBe(
      'Íñigo Glimworth y de un familiar sin nombre'
    )
  })
})
