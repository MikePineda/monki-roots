import { catalogText } from '../../../testing/catalog-text'
import { DESCENDANT_STEPS, lineCode, linesTo } from '../tree/descendant_line'
import {
  ancestorRoleKey,
  descendantQuestionKey,
  descendantWord,
  invitedDescendantKey,
  lineAnswerKey,
  throughKey,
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

  it('test_what_a_woman_is_to_somebody_names_every_step_of_the_way_up_to_her', () => {
    const answers = (steps: 1 | 2 | 3) =>
      linesTo('female', steps).map((line) => said('es', lineAnswerKey(line)))

    expect(answers(1)).toEqual(['Es mi mamá'])
    expect(answers(2)).toEqual([
      'Es mi abuela: la mamá de mi mamá',
      'Es mi abuela: la mamá de mi papá',
    ])
    expect(answers(3)).toEqual([
      'Es mi bisabuela: la mamá de la mamá de mi mamá',
      'Es mi bisabuela: la mamá del papá de mi mamá',
      'Es mi bisabuela: la mamá de la mamá de mi papá',
      'Es mi bisabuela: la mamá del papá de mi papá',
    ])
  })

  it('test_what_a_man_is_to_somebody_names_every_step_of_the_way_up_to_him', () => {
    const answers = (language: 'es' | 'en') =>
      [1, 2, 3].flatMap((steps) =>
        linesTo('male', steps as 1 | 2 | 3).map((line) => said(language, lineAnswerKey(line)))
      )

    expect(answers('es')).toEqual([
      'Es mi papá',
      'Es mi abuelo: el papá de mi mamá',
      'Es mi abuelo: el papá de mi papá',
      'Es mi bisabuelo: el papá de la mamá de mi mamá',
      'Es mi bisabuelo: el papá del papá de mi mamá',
      'Es mi bisabuelo: el papá de la mamá de mi papá',
      'Es mi bisabuelo: el papá del papá de mi papá',
    ])
    expect(answers('en')).toEqual([
      'He is my father',
      "He is my grandfather: my mother's father",
      "He is my grandfather: my father's father",
      "He is my great-grandfather: my mother's mother's father",
      "He is my great-grandfather: my mother's father's father",
      "He is my great-grandfather: my father's mother's father",
      "He is my great-grandfather: my father's father's father",
    ])
  })

  it('test_every_line_has_an_answer_of_its_own_in_both_languages', () => {
    const lines = DESCENDANT_STEPS.flatMap((steps) => linesTo('unknown', steps))

    expect(lines).toHaveLength(14)
    for (const language of ['es', 'en'] as const) {
      const answers = lines.map((line) => said(language, lineAnswerKey(line)))
      expect(new Set(answers).size, language).toBe(lines.length)
    }
    expect(lineAnswerKey(['mother', 'father'])).toBe(
      `who.outsider.is.${lineCode(['mother', 'father'])}`
    )
  })

  it('test_the_sender_of_an_invitation_says_each_step_in_the_words_of_its_reader', () => {
    const through = (['mother', 'father'] as const).flatMap((step) =>
      ([0, 1] as const).map((at) => said('es', throughKey(at, step)))
    )

    expect(through).toEqual(['Por su mamá', 'Por su abuela', 'Por su papá', 'Por su abuelo'])
    expect(([0, 1] as const).map((at) => said('es', throughKey(at, 'label')))).toEqual([
      '¿Por su mamá o por su papá?',
      '¿Por su abuela o por su abuelo?',
    ])
    expect(DESCENDANT_STEPS.map((steps) => said('es', ancestorRoleKey(steps, 'mother')))).toEqual([
      'Su mamá',
      'Su abuela',
      'Su bisabuela',
    ])
    expect(DESCENDANT_STEPS.map((steps) => said('en', ancestorRoleKey(steps, 'father')))).toEqual([
      'Their father',
      'Their grandfather',
      'Their great-grandfather',
    ])
  })

  it('test_every_distance_has_its_words_in_both_languages', () => {
    for (const steps of DESCENDANT_STEPS) {
      for (const language of ['es', 'en'] as const) {
        expect(said(language, invitedDescendantKey(steps))).not.toBe('')
      }
    }
    expect(DESCENDANT_STEPS.map(descendantWord)).toEqual(['child', 'grandchild', 'greatGrandchild'])
  })
})
