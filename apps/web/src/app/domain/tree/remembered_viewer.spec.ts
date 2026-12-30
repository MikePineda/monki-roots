import { linesTo } from './descendant_line'
import {
  readRememberedViewer,
  rememberedBeside,
  rememberedDescendant,
  rememberedLook,
  selfOf,
} from './remembered_viewer'
import { NOBODY_CHOSEN } from './viewer_choice'

describe('what a device remembers of who looks at a tree', () => {
  it('test_a_descendant_is_read_back_as_it_was_kept', () => {
    for (const steps of [1, 2, 3] as const) {
      for (const line of linesTo('unknown', steps)) {
        for (const partnerId of [null, 'x"y, [z]']) {
          const of = { personId: 'a/b: ñ', line, partnerId }

          expect(readRememberedViewer(rememberedDescendant(of))).toEqual({ kind: 'descendant', of })
        }
      }
    }
  })

  it('test_a_kept_descendant_can_never_be_the_id_of_a_person', () => {
    const kept = rememberedDescendant({
      personId: 'dad',
      line: ['mother', 'father'],
      partnerId: null,
    })

    expect(kept.trim()).not.toBe(kept)
  })

  it('test_nothing_kept_and_not_now_are_two_answers', () => {
    expect(readRememberedViewer(null)).toEqual({ kind: 'unasked' })
    expect(readRememberedViewer(NOBODY_CHOSEN)).toEqual({ kind: 'nobody' })
  })

  it.each([
    'dad',
    'descendant:["m","dad",null]',
    ' descendant:',
    ' descendant:{"line":"m"}',
    ' descendant:["mfmf","dad",null]',
    ' descendant:["x","dad",null]',
    ' descendant:["m","",null]',
    ' descendant:["m","dad"]',
    ' descendant:["m","dad","dad"]',
    ' descendant:["m","dad",7]',
    ' descendant:["m",7,null]',
  ])('test_any_other_text_is_the_id_of_a_person: %j', (kept) => {
    expect(readRememberedViewer(kept)).toEqual({ kind: 'person', personId: kept })
  })

  it.each([' descendant:1:dad', ' descendant:2:grandpa', ' descendant:3:a:b'])(
    'test_what_was_kept_before_the_way_up_was_asked_is_nobody_of_the_tree_so_the_device_is_asked_again: %j',
    (kept) => {
      // It says how far below and not through whom: nothing is made up for what it lacks.
      expect(readRememberedViewer(kept)).toEqual({ kind: 'person', personId: kept })
    }
  )

  it.each(['dad', 'x"y, [z]', null])(
    'test_whoever_is_something_else_to_the_family_is_read_back_with_the_person_they_named: %j',
    (personId) => {
      const kept = rememberedBeside(personId)

      expect(readRememberedViewer(kept)).toEqual({ kind: 'beside', personId })
      expect(readRememberedViewer(rememberedLook('grandpa', kept))).toEqual({
        ...{ kind: 'look', personId: 'grandpa', self: kept },
      })
      // No id of a person begins with a space.
      expect(kept.trimStart()).not.toBe(kept)
    }
  )

  it.each([' beside:', ' beside:[]', ' beside:[7]', ' beside:[""]', ' beside:["dad",1]'])(
    'test_a_text_that_does_not_say_whom_is_nobody_of_the_tree: %j',
    (kept) => {
      expect(readRememberedViewer(kept)).toEqual({ kind: 'person', personId: kept })
    }
  )

  describe('a look as somebody else', () => {
    const descendant = rememberedDescendant({ personId: 'dad', line: ['mother'], partnerId: null })

    it.each([null, NOBODY_CHOSEN, 'root', 'a/b: ñ "x"', descendant])(
      'test_a_look_is_read_back_with_what_the_device_had_answered_before: %j',
      (self) => {
        const kept = rememberedLook('grandpa', self)

        expect(readRememberedViewer(kept)).toEqual({ kind: 'look', personId: 'grandpa', self })
        expect(selfOf(kept)).toBe(self)
      }
    )

    it('test_a_kept_look_can_never_be_the_id_of_a_person', () => {
      const kept = rememberedLook('grandpa', 'root')

      expect(kept.trim()).not.toBe(kept)
    })

    it('test_a_look_from_a_look_keeps_who_the_device_said_it_is', () => {
      const kept = rememberedLook('founder', rememberedLook('grandpa', 'root'))

      expect(readRememberedViewer(kept)).toEqual({
        kind: 'look',
        personId: 'founder',
        self: 'root',
      })
    })

    it.each([null, NOBODY_CHOSEN, 'root', descendant])(
      'test_whoever_looks_as_nobody_else_is_who_they_said: %j',
      (kept) => {
        expect(selfOf(kept)).toBe(kept)
      }
    )

    it.each([
      ' looking:',
      ' looking:{"as":"dad"}',
      ' looking:["dad"]',
      ' looking:["","root"]',
      ' looking:[7,"root"]',
      ' looking:["dad",7]',
      ' looking:["dad","root","more"]',
      ' looking:["dad"," looking:[\\"mum\\",\\"root\\"]"]',
      'looking:["dad","root"]',
    ])('test_a_look_that_does_not_say_all_of_it_is_nobody_of_the_tree: %j', (kept) => {
      expect(readRememberedViewer(kept)).toEqual({ kind: 'person', personId: kept })
    })
  })
})
