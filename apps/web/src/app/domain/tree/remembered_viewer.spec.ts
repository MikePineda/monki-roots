import { linesTo } from './descendant_line'
import { readRememberedViewer, rememberedDescendant } from './remembered_viewer'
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
})
