import { below } from '../../../testing/descendants-of'
import { descendantSteps, type DescendantViewer } from '../tree/descendant_viewer'
import { rememberedDescendant, rememberedLook } from '../tree/remembered_viewer'
import { NOBODY_CHOSEN } from '../tree/viewer_choice'
import type { Invitation } from './invitation_address'
import { viewerQuestion } from './viewer_question'

const personIds = ['root', 'dad', 'mum', 'grandpa']
const livingIds = new Set(['root', 'dad', 'mum'])
const tree = { personIds, livingIds }
const self = (personId: string): Invitation => ({ kind: 'self', personId })

describe('what a device is asked before the pages of a tree', () => {
  it('test_a_device_that_remembers_nobody_is_asked_who_it_is', () => {
    expect(viewerQuestion({ remembered: null, invitation: null, ...tree })).toEqual({
      kind: 'who',
    })
  })

  it.each(['root', 'dad', 'grandpa', NOBODY_CHOSEN])(
    'test_a_device_that_answered_is_not_asked: %j',
    (remembered) => {
      expect(viewerQuestion({ remembered, invitation: null, ...tree })).toEqual({ kind: 'none' })
    }
  )

  it('test_a_remembered_viewer_the_tree_no_longer_has_is_asked_again', () => {
    const remembered = 'somebody the tree no longer has'

    expect(viewerQuestion({ remembered, invitation: null, ...tree })).toEqual({ kind: 'who' })
    expect(viewerQuestion({ remembered, invitation: self('dad'), ...tree })).toEqual({
      kind: 'invited',
      personId: 'dad',
    })
  })

  it.each([null, 'root', 'mum', 'grandpa', NOBODY_CHOSEN])(
    'test_an_invitation_is_a_question_whatever_the_device_answered: %j',
    (remembered) => {
      expect(viewerQuestion({ remembered, invitation: self('dad'), ...tree })).toEqual({
        kind: 'invited',
        personId: 'dad',
      })
    }
  )

  it('test_an_invitation_for_whom_the_device_remembers_asks_nothing', () => {
    expect(viewerQuestion({ remembered: 'dad', invitation: self('dad'), ...tree })).toEqual({
      kind: 'none',
    })
  })

  it('test_a_look_as_somebody_else_asks_nothing_and_does_not_answer_for_that_person', () => {
    const looking = rememberedLook('grandpa', 'dad')

    expect(viewerQuestion({ remembered: looking, invitation: null, ...tree })).toEqual({
      kind: 'none',
    })
    // The device said it is `dad`: a link for `dad` is answered, look or no look.
    expect(viewerQuestion({ remembered: looking, invitation: self('dad'), ...tree })).toEqual({
      kind: 'none',
    })
    // Looking as `mum` is not having said "it's me" to a link for her.
    const asMum = rememberedLook('mum', 'dad')
    expect(viewerQuestion({ remembered: asMum, invitation: self('mum'), ...tree })).toEqual({
      kind: 'invited',
      personId: 'mum',
    })
  })

  it('test_an_invitation_for_somebody_the_tree_does_not_serve_counts_as_none', () => {
    const invitation = self('stranger')

    expect(viewerQuestion({ remembered: null, invitation, ...tree })).toEqual({ kind: 'who' })
    expect(viewerQuestion({ remembered: 'mum', invitation, ...tree })).toEqual({ kind: 'none' })
    // Remembered once and gone from the tree since: nobody to ask about, and no answer left.
    expect(viewerQuestion({ remembered: 'stranger', invitation, ...tree })).toEqual({
      kind: 'who',
    })
    // An id that is only in the list of the living is not a person of the tree.
    const livingElsewhere = new Set([...livingIds, 'stranger'])
    expect(
      viewerQuestion({ remembered: null, invitation, personIds, livingIds: livingElsewhere })
    ).toEqual({ kind: 'who' })
  })

  it('test_an_invitation_for_somebody_who_died_asks_the_plain_question', () => {
    const invitation = self('grandpa')

    expect(viewerQuestion({ remembered: null, invitation, ...tree })).toEqual({ kind: 'who' })
    expect(viewerQuestion({ remembered: 'mum', invitation, ...tree })).toEqual({ kind: 'none' })
    expect(viewerQuestion({ remembered: NOBODY_CHOSEN, invitation, ...tree })).toEqual({
      kind: 'none',
    })
  })

  describe('for a descendant of somebody in the tree', () => {
    const grandchild = below('dad', 2)
    const asGrandchild = rememberedDescendant(grandchild)
    /** A link whose sender did not say through whom. */
    const descendant = (personId: string, steps: 1 | 2 | 3 = 2): Invitation => ({
      ...{ kind: 'descendant', personId, steps, line: null, partnerId: null },
    })
    /** A link that says all of it. */
    const whole = (viewer: DescendantViewer): Invitation => ({
      ...{ kind: 'descendant', steps: descendantSteps(viewer) },
      ...viewer,
    })

    it('test_a_device_that_said_whose_descendant_it_is_is_not_asked', () => {
      expect(viewerQuestion({ remembered: asGrandchild, invitation: null, ...tree })).toEqual({
        kind: 'none',
      })
    })

    it('test_a_descendant_who_looks_as_somebody_else_is_still_who_the_link_says', () => {
      const looking = rememberedLook('grandpa', asGrandchild)

      expect(
        viewerQuestion({ remembered: looking, invitation: whole(grandchild), ...tree })
      ).toEqual({ kind: 'none' })
    })

    it('test_a_new_version_without_the_chosen_person_asks_again', () => {
      const newer = { personIds: ['root', 'mum'], livingIds }

      expect(viewerQuestion({ remembered: asGrandchild, invitation: null, ...newer })).toEqual({
        kind: 'who',
      })
    })

    it('test_what_a_device_kept_before_the_way_up_was_asked_asks_again', () => {
      const kept = ' descendant:2:dad'

      expect(viewerQuestion({ remembered: kept, invitation: null, ...tree })).toEqual({
        kind: 'who',
      })
    })

    it.each([null, 'root', NOBODY_CHOSEN, rememberedDescendant(below('dad', 1))])(
      'test_an_invitation_for_a_descendant_is_a_question_whatever_the_device_answered: %j',
      (remembered) => {
        expect(viewerQuestion({ remembered, invitation: descendant('dad'), ...tree })).toEqual({
          kind: 'invitedDescendant',
          of: descendant('dad'),
        })
      }
    )

    it('test_a_link_that_does_not_say_through_whom_is_answered_by_a_device_that_far_below', () => {
      // Whatever way up and whatever partner it said: the link asks neither.
      for (const kept of [
        grandchild,
        below('dad', 2, 'mum'),
        { ...grandchild, line: ['father', 'father'] as const },
      ]) {
        const remembered = rememberedDescendant(kept)

        expect(viewerQuestion({ remembered, invitation: descendant('dad'), ...tree })).toEqual({
          kind: 'none',
        })
      }
    })

    it('test_a_link_that_says_all_of_it_is_answered_by_the_same_viewer_only', () => {
      const invitation = whole(below('dad', 2, 'mum'))
      const ask = (kept: DescendantViewer) =>
        viewerQuestion({ remembered: rememberedDescendant(kept), invitation, ...tree })

      expect(ask(below('dad', 2, 'mum'))).toEqual({ kind: 'none' })
      // The other side of the family, or one ancestor less, is somebody else.
      expect(ask(below('dad', 2))).toEqual({ kind: 'invitedDescendant', of: invitation })
      expect(ask({ ...below('dad', 2, 'mum'), line: ['father', 'father'] })).toEqual({
        kind: 'invitedDescendant',
        of: invitation,
      })
    })

    it('test_a_descendant_of_somebody_who_died_is_asked_about_like_one_of_the_living', () => {
      expect(livingIds.has('grandpa')).toBe(false)
      expect(
        viewerQuestion({ remembered: null, invitation: descendant('grandpa', 3), ...tree })
      ).toEqual({ kind: 'invitedDescendant', of: descendant('grandpa', 3) })
    })

    it('test_a_descendant_of_somebody_the_tree_does_not_serve_counts_as_none', () => {
      const invitation = descendant('stranger', 1)

      expect(viewerQuestion({ remembered: null, invitation, ...tree })).toEqual({ kind: 'who' })
      expect(viewerQuestion({ remembered: 'mum', invitation, ...tree })).toEqual({ kind: 'none' })
    })

    it('test_a_link_with_a_partner_the_tree_does_not_serve_counts_as_none', () => {
      const invitation = whole(below('dad', 1, 'stranger'))

      expect(viewerQuestion({ remembered: null, invitation, ...tree })).toEqual({ kind: 'who' })
      expect(viewerQuestion({ remembered: 'mum', invitation, ...tree })).toEqual({ kind: 'none' })
    })

    it('test_a_viewer_of_the_tree_is_still_asked_whether_they_descend_from_themselves', () => {
      // The link is about somebody who is not in the tree: being that ancestor answers nothing.
      expect(viewerQuestion({ remembered: 'dad', invitation: descendant('dad'), ...tree })).toEqual(
        { kind: 'invitedDescendant', of: descendant('dad') }
      )
    })
  })
})
