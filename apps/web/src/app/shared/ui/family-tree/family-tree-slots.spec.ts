import { fullFamily } from '../../../../testing/drawn-family'
import { treeLayout } from './family-tree-layout'
import { placed } from './family-tree-sight'
import { TreeSlots } from './family-tree-slots'

describe('the elements of the cards', () => {
  const layout = treeLayout(fullFamily(3), 1)
  const marks = (...ids: string[]) => ids.map((id) => placed(layout, layout.byId.get(id)!, 170))
  const read = (slots: TreeSlots, ...ids: string[]) =>
    slots.of(marks(...ids)).map(({ slot }) => slot)

  it('test_a_card_that_stays_keeps_its_element_and_a_new_one_takes_a_free_one', () => {
    const slots = new TreeSlots()
    expect(read(slots, '1', '2', '3')).toEqual([0, 1, 2])
    expect(read(slots, '7', '3', '1')).toEqual([1, 2, 0])
    expect(read(slots, '3')).toEqual([2])
    expect(read(slots, '8', '9', '3', '10')).toEqual([0, 1, 2, 3])
  })
})
