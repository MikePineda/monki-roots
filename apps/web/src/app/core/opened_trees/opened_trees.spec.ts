import { TestBed } from '@angular/core/testing'
import { OPENED_TREES_KEY, OpenedTrees } from './opened_trees'

const visit = () => {
  TestBed.resetTestingModule()
  return TestBed.inject(OpenedTrees)
}
const glim = { slug: 'glim', name: 'Familia Glimworth' }
const fizz = { slug: 'fizz', name: 'Familia Fizzlemoor' }

describe('OpenedTrees', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('test_opened_trees_are_remembered_with_the_last_one_first', () => {
    const trees = visit()
    trees.remember(glim)
    trees.remember(fizz)
    trees.remember({ ...glim, name: 'Glimworth' })

    expect(visit().list()).toEqual([{ slug: 'glim', name: 'Glimworth' }, fizz])
  })

  it('test_only_the_slug_and_the_name_are_written', () => {
    visit().remember({ ...glim, unlocked: true } as typeof glim)

    expect(JSON.parse(localStorage.getItem(OPENED_TREES_KEY)!)).toEqual([glim])
  })

  it('test_a_forgotten_tree_leaves_nothing_behind', () => {
    const trees = visit()
    trees.remember(glim)
    trees.forget('glim')

    expect(trees.list()).toEqual([])
    expect(localStorage).toHaveLength(0)
  })

  it.each(['{', '{}', '"x"', '[1, null, {"slug": ""}, {"slug": "a"}]'])(
    'test_a_damaged_list_is_ignored: %s',
    (stored) => {
      localStorage.setItem(OPENED_TREES_KEY, stored)

      expect(visit().list()).toEqual([])
    }
  )

  it('test_blocked_storage_keeps_the_list_for_this_visit', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    const trees = visit()
    trees.remember(glim)

    expect(trees.list()).toEqual([glim])
  })
})
