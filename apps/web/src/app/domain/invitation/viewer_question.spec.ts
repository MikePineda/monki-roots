import { NOBODY_CHOSEN } from '../tree/viewer_choice'
import { viewerQuestion } from './viewer_question'

const personIds = ['root', 'dad', 'mum']

describe('what a device is asked before the pages of a tree', () => {
  it('test_a_device_that_remembers_nobody_is_asked_who_it_is', () => {
    expect(viewerQuestion({ remembered: null, invited: null, personIds })).toEqual({ kind: 'who' })
  })

  it.each(['root', 'dad', 'somebody the tree no longer has', NOBODY_CHOSEN])(
    'test_a_device_that_answered_is_not_asked: %j',
    (remembered) => {
      expect(viewerQuestion({ remembered, invited: null, personIds })).toEqual({ kind: 'none' })
    }
  )

  it.each([null, 'root', 'mum', NOBODY_CHOSEN])(
    'test_an_invitation_is_a_question_whatever_the_device_answered: %j',
    (remembered) => {
      expect(viewerQuestion({ remembered, invited: 'dad', personIds })).toEqual({
        kind: 'invited',
        personId: 'dad',
      })
    }
  )

  it('test_an_invitation_for_whom_the_device_remembers_asks_nothing', () => {
    expect(viewerQuestion({ remembered: 'dad', invited: 'dad', personIds })).toEqual({
      kind: 'none',
    })
  })

  it('test_an_invitation_for_somebody_the_tree_does_not_serve_counts_as_none', () => {
    expect(viewerQuestion({ remembered: null, invited: 'stranger', personIds })).toEqual({
      kind: 'who',
    })
    expect(viewerQuestion({ remembered: 'mum', invited: 'stranger', personIds })).toEqual({
      kind: 'none',
    })
    // Remembered once and gone from the tree since: the link is as wrong as any other.
    expect(viewerQuestion({ remembered: 'stranger', invited: 'stranger', personIds })).toEqual({
      kind: 'none',
    })
  })
})
