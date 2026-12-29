import { NOBODY_CHOSEN, viewerFrom } from './viewer_choice'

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
})
