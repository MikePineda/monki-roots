import { readRememberedViewer, rememberedDescendant } from './remembered_viewer'
import { NOBODY_CHOSEN } from './viewer_choice'

describe('what a device remembers of who looks at a tree', () => {
  it('test_a_descendant_is_read_back_as_it_was_kept', () => {
    for (const steps of [1, 2, 3] as const) {
      const of = { personId: 'a/b: ñ', steps }

      expect(readRememberedViewer(rememberedDescendant(of))).toEqual({ kind: 'descendant', of })
    }
  })

  it('test_a_kept_descendant_can_never_be_the_id_of_a_person', () => {
    const kept = rememberedDescendant({ personId: 'dad', steps: 2 })

    expect(kept.trim()).not.toBe(kept)
  })

  it('test_nothing_kept_and_not_now_are_two_answers', () => {
    expect(readRememberedViewer(null)).toEqual({ kind: 'unasked' })
    expect(readRememberedViewer(NOBODY_CHOSEN)).toEqual({ kind: 'nobody' })
  })

  it.each(['dad', 'descendant:2:dad', ' descendant:4:dad', ' descendant:0:dad', ' descendant:2:'])(
    'test_any_other_text_is_the_id_of_a_person: %j',
    (kept) => {
      expect(readRememberedViewer(kept)).toEqual({ kind: 'person', personId: kept })
    }
  )
})
