import { readVisitorAnswer, VISITOR_NAME_MAX, VISITOR_NOTE_MAX } from '@monkiroots/shared'
import { DEVICE_VIEWER_ID, relativeBetweenId } from '../tree/device_only_person'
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
      note: 'Soy su vecina',
    })
  })

  it('test_knowing_nobody_is_another_relation_about_nobody', () => {
    expect(visitorAnswer({ name: '', side: 'unknown', ending: ENDINGS.nobody })).toEqual({
      name: null,
      side: 'unknown',
      identity: { kind: 'other', personId: null, note: null },
    })
  })

  describe('nobody who exists on a device only is ever sent', () => {
    const identity = (ending: VisitorEnding, descends?: typeof grandchild | null) =>
      visitorAnswer({ name: 'Tavrik Glimworth', side: 'paternal', ending, descends }).identity
    const between = relativeBetweenId(1)

    it('test_you_are_sent_as_the_way_up_that_you_stand_for', () => {
      expect(identity({ kind: 'person', personId: DEVICE_VIEWER_ID }, grandchild)).toEqual({
        ...{ kind: 'descendant', ancestor: 'grandpa', through: 'mf', partner: 'gran' },
      })
    })

    it.each([undefined, null])(
      'test_you_without_a_known_way_up_are_another_relation_about_nobody: %s',
      (descends) => {
        expect(identity({ kind: 'person', personId: DEVICE_VIEWER_ID }, descends)).toEqual({
          ...{ kind: 'other', personId: null, note: null },
        })
      }
    )

    it('test_a_relative_in_between_is_nobody_the_server_knows', () => {
      expect(identity({ kind: 'person', personId: between }, grandchild)).toEqual({
        ...{ kind: 'other', personId: null, note: null },
      })
      expect(identity({ kind: 'other', personId: between, note: 'Mi madre.' })).toEqual({
        ...{ kind: 'other', personId: null, note: 'Mi madre.' },
      })
    })

    it('test_a_way_up_never_ends_or_passes_by_somebody_of_the_device', () => {
      const fromYou = { ...grandchild, personId: DEVICE_VIEWER_ID }
      const withYou = { ...grandchild, partnerId: between }

      expect(identity({ kind: 'descendant', viewer: fromYou })).toEqual({
        ...{ kind: 'other', personId: null, note: null },
      })
      expect(identity({ kind: 'descendant', viewer: withYou })).toEqual({
        ...{ kind: 'descendant', ancestor: 'grandpa', through: 'mf', partner: null },
      })
      expect(identity({ kind: 'person', personId: DEVICE_VIEWER_ID }, fromYou)).toEqual({
        ...{ kind: 'other', personId: null, note: null },
      })
    })

    it('test_whatever_the_ending_the_answer_carries_no_id_of_the_device_and_the_server_reads_it', () => {
      const deviceIds = [DEVICE_VIEWER_ID, between, relativeBetweenId(2)]
      const endings: VisitorEnding[] = deviceIds.flatMap((id) => [
        { kind: 'person', personId: id },
        { kind: 'other', personId: id, note: null },
        { kind: 'descendant', viewer: { ...grandchild, personId: id } },
        { kind: 'descendant', viewer: { ...grandchild, partnerId: id } },
      ])

      for (const ending of endings) {
        for (const descends of [null, grandchild, { ...grandchild, partnerId: between }]) {
          const answer = visitorAnswer({ name: 'Tavrik', side: 'both', ending, descends })

          expect(readVisitorAnswer(JSON.parse(JSON.stringify(answer)))).toEqual(answer)
          for (const id of deviceIds) expect(JSON.stringify(answer)).not.toContain(id.trim())
        }
      }
    })
  })

  it('test_the_name_goes_as_it_was_typed_with_its_letters_and_single_spaces', () => {
    const name = '  Íñigo \t de la\u00a0MORPLINGTON '

    expect(visitorAnswer({ name, side: null, ending: ENDINGS.nobody }).name).toBe(
      'Íñigo de la MORPLINGTON'
    )
  })

  it('test_what_nobody_sees_in_a_name_or_a_note_is_not_sent', () => {
    // A zero width space, a mark that turns the direction around, a selector of a variation.
    const ending = { kind: 'other' as const, personId: null, note: 'Ve\u200bcina\u202e \ufe0f' }
    const { name, identity } = visitorAnswer({ name: 'Tav\u200drik\u2060', side: null, ending })

    expect(name).toBe('Tavrik')
    expect(identity).toMatchObject({ note: 'Vecina' })
  })

  it.each(['', '   ', '\u200b\u200d', '\u2800 \ufeff', '<>'])(
    'test_a_text_with_nothing_to_see_in_it_is_none: %j',
    (text) => {
      const ending = { kind: 'other' as const, personId: 'dad', note: text }
      const { name, identity } = visitorAnswer({ name: text, side: null, ending })

      expect(name).toBeNull()
      expect(identity).toEqual({ kind: 'other', personId: 'dad', note: null })
    }
  )

  it('test_what_is_sent_is_what_the_server_would_keep', () => {
    const ending = { kind: 'other' as const, personId: null, note: ' una\u200b  <b>nota</b> ' }
    const answer = visitorAnswer({ name: ' Ysolde\u00a0 Skrindle\ufe0f ', side: null, ending })

    expect(readVisitorAnswer(structuredClone(answer))).toEqual(answer)
  })

  it('test_a_name_and_a_note_stop_where_the_server_does', () => {
    const long = `${'ñ'.repeat(VISITOR_NAME_MAX - 1)}👪 and more`
    const ending = { kind: 'other' as const, personId: null, note: 'x'.repeat(5000) }
    const { name, identity } = visitorAnswer({ name: long, side: null, ending })

    expect([...name!]).toHaveLength(VISITOR_NAME_MAX)
    expect(name!.endsWith('👪')).toBe(true)
    expect(identity).toMatchObject({ note: 'x'.repeat(VISITOR_NOTE_MAX) })
  })

  it('test_a_cut_never_leaves_a_space_at_the_end', () => {
    const long = `${'x'.repeat(VISITOR_NAME_MAX - 1)} y`

    expect(visitorAnswer({ name: long, side: null, ending: ENDINGS.nobody }).name).toBe(
      'x'.repeat(VISITOR_NAME_MAX - 1)
    )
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

  it('test_another_relation_draws_the_tree_beside_the_person_they_chose', () => {
    // Being close to somebody is not being them.
    expect(drawnFrom(ENDINGS.other)).toEqual({ kind: 'beside', personId: 'dad' })
  })

  it('test_knowing_nobody_draws_the_tree_beside_nobody_which_is_its_root', () => {
    expect(drawnFrom(ENDINGS.nobody)).toEqual({ kind: 'beside', personId: null })
  })
})
