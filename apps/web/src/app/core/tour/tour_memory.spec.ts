import { TestBed } from '@angular/core/testing'
import { TourMemory, tourStorageKey } from './tour_memory'

describe('TourMemory', () => {
  const memory = () => {
    TestBed.resetTestingModule()
    return TestBed.inject(TourMemory)
  }
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('test_that_the_tour_was_answered_is_remembered_on_the_device_by_tree', () => {
    const first = memory()
    expect(first.isOver('glim')).toBe(false)
    first.remember('glim')

    expect(first.isOver('glim')).toBe(true)
    expect(memory().isOver('glim')).toBe(true)
    expect(memory().isOver('other')).toBe(false)
  })

  it('test_a_tree_that_was_closed_leaves_nothing_behind', () => {
    const one = memory()
    one.remember('glim')
    one.forget('glim')

    expect(one.isOver('glim')).toBe(false)
    expect(localStorage.length).toBe(0)
  })

  it('test_with_storage_blocked_it_lasts_for_this_visit', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const one = memory()
    expect(one.isOver('glim')).toBe(false)
    one.remember('glim')
    expect(one.isOver('glim')).toBe(true)
  })

  it('test_what_another_tab_answers_counts_here', () => {
    const one = memory()
    expect(one.isOver('glim')).toBe(false)
    localStorage.setItem(tourStorageKey('glim'), 'over')
    window.dispatchEvent(
      new StorageEvent('storage', { key: tourStorageKey('glim'), storageArea: localStorage })
    )

    expect(one.isOver('glim')).toBe(true)
  })
})
