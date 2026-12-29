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
})
