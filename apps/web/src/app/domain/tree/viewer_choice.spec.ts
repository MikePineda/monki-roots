import { below } from '../../../testing/descendants-of'
import { DEVICE_VIEWER_ID, relativeBetweenId } from './device_only_person'
import { rememberedBeside, rememberedDescendant, rememberedLook } from './remembered_viewer'
import {
  descendantFrom,
  lookedAs,
  NOBODY_CHOSEN,
  standingAnswer,
  viewerFrom,
  speaksOfTheTree,
  speaksToYou,
  whoLooks,
} from './viewer_choice'

const hasParents = () => true
const tree = { rootPersonId: 'root', personIds: ['root', 'dad'], hasParents }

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
    expect(
      viewerFrom(NOBODY_CHOSEN, { rootPersonId: 'root', personIds: ['root', ''], hasParents })
    ).toBe('root')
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

  describe('somebody with another relation, who named a person', () => {
    const beside = rememberedBeside('dad')

    it('test_the_tree_is_drawn_from_the_person_they_named_and_they_are_not_that_person', () => {
      expect(viewerFrom(beside, tree)).toBe('dad')
      expect(whoLooks(beside, tree)).toBe('watching')
      expect(speaksToYou(whoLooks(beside, tree))).toBe(false)
      expect(descendantFrom(beside, tree)).toBeNull()
    })

    it('test_the_tree_is_drawn_from_its_root_when_it_knows_no_parent_of_that_person', () => {
      const alone = { ...tree, hasParents: (id: string) => id !== 'dad' }

      expect(viewerFrom(beside, alone)).toBe('root')
      expect(whoLooks(beside, alone)).toBe('watching')
    })

    it('test_the_tree_is_drawn_from_its_root_when_that_person_left_it_and_nothing_is_asked', () => {
      const without = { ...tree, personIds: ['root'] }

      expect(viewerFrom(beside, without)).toBe('root')
      expect(standingAnswer(beside, without.personIds)).toBe(beside)
    })

    it('test_whoever_knows_nobody_sees_the_tree_from_its_root', () => {
      const nobody = rememberedBeside(null)

      expect(viewerFrom(nobody, tree)).toBe('root')
      expect(standingAnswer(nobody, tree.personIds)).toBe(nobody)
    })

    it('test_nobody_is_beside_a_person_of_the_device', () => {
      const odd = { ...tree, personIds: ['root', DEVICE_VIEWER_ID] }

      expect(viewerFrom(rememberedBeside(DEVICE_VIEWER_ID), odd)).toBe('root')
    })

    it.each([
      [beside, true],
      [rememberedBeside(null), true],
      [rememberedBeside('gone'), true],
      [rememberedLook('gone', beside), true],
      [rememberedLook('root', beside), false],
      [NOBODY_CHOSEN, false],
      ['dad', false],
      [null, false],
    ])('test_the_app_speaks_of_the_tree_to_them_and_to_nobody_else: %j %s', (kept, isSaid) => {
      expect(speaksOfTheTree(kept, tree)).toBe(isSaid)
    })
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
    expect(viewerFrom(kept, { rootPersonId: 'dad', personIds: ['dad'], hasParents })).toBe('dad')
  })

  it.each([DEVICE_VIEWER_ID, relativeBetweenId(1)])(
    'test_nobody_descends_from_a_device_only_person_or_beside_one: %j',
    (id) => {
      const odd = { rootPersonId: 'root', personIds: ['root', 'dad'], hasParents }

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
      const odd = { rootPersonId: 'root', personIds: ['root', 'dad', taken], hasParents }
      const kept = rememberedDescendant(below('dad', 3))

      expect(viewerFrom(kept, odd)).toBe('root')
      expect(descendantFrom(kept, odd)).toBeNull()
    }
  )

  it('test_a_page_says_your_only_to_whoever_said_who_they_are_and_looks_at_their_own_tree', () => {
    expect((['you', 'outside', 'looking', 'watching'] as const).filter(speaksToYou)).toEqual([
      ...['you', 'outside'],
    ])
    expect(speaksToYou(null)).toBe(false)
  })

  describe('looking as somebody else for a while', () => {
    const family = { rootPersonId: 'root', personIds: ['root', 'dad', 'grandpa'], hasParents }
    const outside = rememberedDescendant(below('dad', 1))

    it.each([NOBODY_CHOSEN, 'dad', 'root', outside])(
      'test_a_look_shows_the_tree_as_that_person_whoever_the_device_is: %j',
      (self) => {
        const kept = rememberedLook('grandpa', self)

        expect(viewerFrom(kept, family)).toBe('grandpa')
        expect(lookedAs(kept, family)).toBe('grandpa')
        // The person looked as is somebody of the tree: nothing of the device is in it meanwhile.
        expect(descendantFrom(kept, family)).toBeNull()
        expect(standingAnswer(kept, family.personIds)).toBe(kept)
      }
    )

    it.each([null, NOBODY_CHOSEN, 'dad', outside])(
      'test_whoever_did_not_ask_to_look_as_somebody_looks_as_nobody: %j',
      (kept) => {
        expect(lookedAs(kept, family)).toBeNull()
      }
    )

    it('test_a_look_as_somebody_the_tree_no_longer_has_is_over_and_the_device_is_who_it_said', () => {
      const without = { rootPersonId: 'root', personIds: ['root', 'dad'], hasParents }

      expect(lookedAs(rememberedLook('grandpa', 'dad'), without)).toBeNull()
      expect(viewerFrom(rememberedLook('grandpa', 'dad'), without)).toBe('dad')
      expect(standingAnswer(rememberedLook('grandpa', 'dad'), without.personIds)).toBe('dad')
      expect(viewerFrom(rememberedLook('grandpa', outside), without)).toBe(DEVICE_VIEWER_ID)
      expect(descendantFrom(rememberedLook('grandpa', outside), without)).toEqual(below('dad', 1))
    })

    it('test_a_look_does_not_answer_who_the_device_is', () => {
      // Never asked, or somebody who left the tree: the question comes, look or no look.
      expect(standingAnswer(rememberedLook('grandpa', null), family.personIds)).toBeNull()
      expect(standingAnswer(rememberedLook('grandpa', 'gone'), family.personIds)).toBeNull()
    })

    it.each([DEVICE_VIEWER_ID, relativeBetweenId(1)])(
      'test_nobody_looks_as_a_person_of_the_device: %j',
      (id) => {
        const odd = { rootPersonId: 'root', personIds: ['root', id], hasParents }

        expect(lookedAs(rememberedLook(id, 'root'), odd)).toBeNull()
      }
    )

    it.each([
      [null, 'watching'],
      [NOBODY_CHOSEN, 'watching'],
      ['somebody the tree no longer has', 'watching'],
      ['dad', 'you'],
      ['root', 'you'],
      [outside, 'outside'],
      [rememberedLook('grandpa', 'dad'), 'looking'],
      [rememberedLook('grandpa', NOBODY_CHOSEN), 'looking'],
      [rememberedLook('grandpa', outside), 'looking'],
      [rememberedLook('gone', 'dad'), 'you'],
      [rememberedLook('gone', NOBODY_CHOSEN), 'watching'],
    ])('test_what_the_top_line_says_depends_on_who_looks: %j is %s', (kept, kind) => {
      expect(whoLooks(kept, family)).toBe(kind)
    })
  })
})
