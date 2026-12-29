import { readVisitorAnswer, VISITOR_NAME_MAX, VISITOR_NOTE_MAX } from '@monkiroots/shared'
import { drawnFrom, type VisitorEnding } from './visitor_ending'
import { visitorAnswer } from './visitor_said'

const grandchild = { personId: 'grandpa', line: ['mother', 'father'] as const, partnerId: 'gran' }
const ENDINGS: Record<VisitorEnding['kind'], VisitorEnding> = {
  person: { kind: 'person', personId: 'uncle' },
  descendant: { kind: 'descendant', viewer: grandchild },
  other: { kind: 'other', personId: 'dad', note: ' Soy   su vecina ' },
  nobody: { kind: 'nobody' },
}

describe('what is sent of what a visitor ended with', () => {
  it('test_a_person_of_the_tree_is_sent_by_their_id', () => {
    const said = { name: '  Tavrik Glimworth  ', side: 'paternal' as const }

    expect(visitorAnswer({ ...said, ending: ENDINGS.person })).toEqual({
      name: 'Tavrik Glimworth',
      side: 'paternal',
      identity: { kind: 'person', personId: 'uncle' },
    })
  })

  it('test_a_descendant_is_sent_with_the_way_up_and_the_partner', () => {
    expect(visitorAnswer({ name: null, side: 'both', ending: ENDINGS.descendant })).toEqual({
      name: null,
      side: 'both',
      identity: { kind: 'descendant', ancestor: 'grandpa', through: 'mf', partner: 'gran' },
    })
  })

  it('test_another_relation_is_sent_with_its_person_and_its_words', () => {
    expect(visitorAnswer({ name: 'Ysolde', side: null, ending: ENDINGS.other }).identity).toEqual({
      kind: 'other',
      personId: 'dad',
      note: 'Soy   su vecina',
    })
  })

  it('test_knowing_nobody_is_another_relation_about_nobody', () => {
    expect(visitorAnswer({ name: '', side: 'unknown', ending: ENDINGS.nobody })).toEqual({
      name: null,
      side: 'unknown',
      identity: { kind: 'other', personId: null, note: null },
    })
  })

  it('test_the_name_goes_as_it_was_typed_less_the_spaces_around_it', () => {
    const name = '  Íñigo  de la MORPLINGTON '

    expect(visitorAnswer({ name, side: null, ending: ENDINGS.nobody }).name).toBe(
      'Íñigo  de la MORPLINGTON'
    )
    expect(visitorAnswer({ name: '   ', side: null, ending: ENDINGS.nobody }).name).toBeNull()
  })

  it('test_a_name_and_a_note_stop_where_the_server_does', () => {
    const long = `${'ñ'.repeat(VISITOR_NAME_MAX - 1)}👪 and more`
    const ending = { kind: 'other' as const, personId: null, note: 'x'.repeat(5000) }
    const { name, identity } = visitorAnswer({ name: long, side: null, ending })

    expect([...name!]).toHaveLength(VISITOR_NAME_MAX)
    expect(name!.endsWith('👪')).toBe(true)
    expect(identity).toMatchObject({ note: 'x'.repeat(VISITOR_NOTE_MAX) })
  })

  it.each(Object.values(ENDINGS))('test_the_server_reads_every_answer: $kind', (ending) => {
    for (const side of ['paternal', 'maternal', 'both', 'unknown', null] as const) {
      const answer = visitorAnswer({ name: 'Ysolde Skrindle', side, ending })

      expect(readVisitorAnswer(structuredClone(answer))).not.toBeNull()
    }
  })
})

describe('whom the tree is drawn from after an ending', () => {
  it('test_a_person_and_a_descendant_look_at_the_tree_themselves', () => {
    expect(drawnFrom(ENDINGS.person)).toEqual({ kind: 'person', personId: 'uncle' })
    expect(drawnFrom(ENDINGS.descendant)).toEqual({ kind: 'descendant', viewer: grandchild })
  })

  it('test_another_relation_and_knowing_nobody_draw_the_tree_from_its_root', () => {
    // Also with a person: being close to somebody is not being them.
    expect(drawnFrom(ENDINGS.other)).toEqual({ kind: 'root' })
    expect(drawnFrom(ENDINGS.nobody)).toEqual({ kind: 'root' })
  })
})
