import { below } from '../../../testing/descendants-of'
import { DEVICE_VIEWER_ID, relativeBetweenId } from './device_only_person'
import { rememberedDescendant } from './remembered_viewer'
import { descendantFrom, NOBODY_CHOSEN, standingAnswer, viewerFrom } from './viewer_choice'

const tree = { rootPersonId: 'root', personIds: ['root', 'dad'] }

describe('who looks at a tree', () => {
  it.each([
    ['dad', 'dad'],
    ['root', 'root'],
    [null, 'root'],
    ['somebody the tree no longer has', 'root'],
  ])('test_a_device_that_remembers_%s_sees_the_tree_as_%s', (chosen, viewer) => {
    expect(viewerFrom(chosen, tree)).toBe(viewer)
  })

  it('test_not_now_is_the_root_even_in_a_tree_with_a_person_without_an_id', () => {
    expect(viewerFrom(NOBODY_CHOSEN, tree)).toBe('root')
    expect(viewerFrom(NOBODY_CHOSEN, { rootPersonId: 'root', personIds: ['root', ''] })).toBe(
      'root'
    )
  })

  it.each([
    ['dad', 'dad'],
    ['root', 'root'],
    [NOBODY_CHOSEN, NOBODY_CHOSEN],
    [null, null],
    ['somebody the tree no longer has', null],
  ])('test_the_answer_%j_of_a_device_stands_as_%j', (chosen, answer) => {
    expect(standingAnswer(chosen, tree.personIds)).toBe(answer)
  })

  it('test_not_now_stands_in_a_tree_with_a_person_without_an_id_and_in_an_empty_one', () => {
    expect(standingAnswer(NOBODY_CHOSEN, ['root', ''])).toBe(NOBODY_CHOSEN)
    expect(standingAnswer(NOBODY_CHOSEN, [])).toBe(NOBODY_CHOSEN)
  })

  it('test_the_answer_of_a_descendant_stands_while_the_tree_has_the_ancestor', () => {
    const kept = rememberedDescendant(below('dad', 2))

    expect(standingAnswer(kept, tree.personIds)).toBe(kept)
    expect(standingAnswer(kept, ['root'])).toBeNull()
    expect(standingAnswer(rememberedDescendant(below('gone', 1)), tree.personIds)).toBeNull()
  })

  it('test_a_descendant_of_somebody_in_the_tree_looks_at_it_as_a_person_of_the_device', () => {
    const kept = rememberedDescendant(below('dad', 2))

    expect(viewerFrom(kept, tree)).toBe(DEVICE_VIEWER_ID)
    expect(descendantFrom(kept, tree)).toEqual(below('dad', 2))
  })

  it('test_a_descendant_of_somebody_the_tree_no_longer_has_sees_it_as_its_root', () => {
    const kept = rememberedDescendant(below('gone', 1))

    expect(viewerFrom(kept, tree)).toBe('root')
    expect(descendantFrom(kept, tree)).toBeNull()
  })

  it('test_a_descendant_of_two_stands_while_the_tree_has_both_and_is_asked_again_without_one', () => {
    const kept = rememberedDescendant(below('dad', 2, 'root'))

    expect(standingAnswer(kept, tree.personIds)).toBe(kept)
    expect(descendantFrom(kept, tree)).toEqual(below('dad', 2, 'root'))
    // Nothing is made up for the half that is gone: no viewer, and the question again.
    expect(standingAnswer(kept, ['dad'])).toBeNull()
    expect(viewerFrom(kept, { rootPersonId: 'dad', personIds: ['dad'] })).toBe('dad')
  })

  it.each([DEVICE_VIEWER_ID, relativeBetweenId(1)])(
    'test_nobody_descends_from_a_device_only_person_or_beside_one: %j',
    (id) => {
      const odd = { rootPersonId: 'root', personIds: ['root', 'dad'] }

      expect(descendantFrom(rememberedDescendant(below(id, 1)), odd)).toBeNull()
      expect(descendantFrom(rememberedDescendant(below('dad', 1, id)), odd)).toBeNull()
    }
  )

  it.each([null, NOBODY_CHOSEN, 'dad', ' descendant:2:dad'])(
    'test_whoever_is_in_the_tree_or_said_nothing_or_not_all_of_it_is_no_descendant: %j',
    (kept) => {
      expect(descendantFrom(kept, tree)).toBeNull()
    }
  )

  it.each([DEVICE_VIEWER_ID, relativeBetweenId(1)])(
    'test_a_tree_that_has_a_reserved_id_after_all_takes_no_device_only_viewer: %j',
    (taken) => {
      const odd = { rootPersonId: 'root', personIds: ['root', 'dad', taken] }
      const kept = rememberedDescendant(below('dad', 3))

      expect(viewerFrom(kept, odd)).toBe('root')
      expect(descendantFrom(kept, odd)).toBeNull()
    }
  )
})
