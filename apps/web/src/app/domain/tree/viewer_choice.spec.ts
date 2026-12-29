import { NOBODY_CHOSEN, standingAnswer, viewerFrom } from './viewer_choice'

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
})
