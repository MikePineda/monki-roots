import { catalogText } from '../../../testing/catalog-text'
import { DESCENDANT_STEPS } from '../tree/descendant_viewer'
import {
  ancestorAnswerKey,
  descendantQuestionKey,
  descendantWord,
  invitedDescendantKey,
} from './descendant_words'

const said = (language: 'es' | 'en', key: string, name = 'Zed') =>
  catalogText({ key, params: key.includes('.title.') ? { name } : {} }, language)

describe('the words for a descendant and for their ancestor', () => {
  it('test_a_link_asks_a_child_a_grandchild_or_a_great_grandchild_without_a_gendered_word', () => {
    expect(DESCENDANT_STEPS.map((steps) => said('es', descendantQuestionKey(steps)))).toEqual([
      '¿Eres hijo o hija de Zed?',
      '¿Eres nieto o nieta de Zed?',
      '¿Eres bisnieto o bisnieta de Zed?',
    ])
    expect(DESCENDANT_STEPS.map((steps) => said('en', descendantQuestionKey(steps)))).toEqual([
      'Are you a child of Zed?',
      'Are you a grandchild of Zed?',
      'Are you a great-grandchild of Zed?',
    ])
  })

  it('test_what_the_person_is_follows_their_gender_and_says_both_without_one', () => {
    const answers = (gender: 'female' | 'male' | 'unknown') =>
      DESCENDANT_STEPS.map((steps) => said('es', ancestorAnswerKey(steps, gender)))

    expect(answers('female')).toEqual(['Es mi madre', 'Es mi abuela', 'Es mi bisabuela'])
    expect(answers('male')).toEqual(['Es mi padre', 'Es mi abuelo', 'Es mi bisabuelo'])
    expect(answers('unknown')).toEqual([
      'Es mi madre o mi padre',
      'Es mi abuela o mi abuelo',
      'Es mi bisabuela o mi bisabuelo',
    ])
  })

  it('test_every_distance_has_its_words_in_both_languages', () => {
    for (const steps of DESCENDANT_STEPS) {
      for (const language of ['es', 'en'] as const) {
        expect(said(language, invitedDescendantKey(steps))).not.toBe('')
        for (const gender of ['female', 'male', 'unknown'] as const) {
          expect(said(language, ancestorAnswerKey(steps, gender))).not.toBe('')
        }
      }
    }
    expect(DESCENDANT_STEPS.map(descendantWord)).toEqual(['child', 'grandchild', 'greatGrandchild'])
  })
})
