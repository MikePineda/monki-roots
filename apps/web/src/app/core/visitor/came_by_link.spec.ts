import { TestBed } from '@angular/core/testing'
import { FAKE_SECRET } from '../../../testing/visitor-requests'
import { CameByLink, cameByLinkKey } from './came_by_link'

describe('CameByLink', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  const device = () => {
    TestBed.resetTestingModule()
    return TestBed.inject(CameByLink)
  }

  it('test_a_device_remembers_by_which_trees_it_came_in_by_a_link', () => {
    device().remember('glim')

    expect(device().has('glim')).toBe(true)
    expect(device().has('other')).toBe(false)
  })

  it('test_it_says_nothing_else_no_link_and_no_name', () => {
    device().remember('glim')

    expect({ ...localStorage }).toEqual({ [cameByLinkKey('glim')]: '1' })
    expect(JSON.stringify({ ...localStorage })).not.toContain(FAKE_SECRET)
  })

  it('test_whoever_keeps_the_tree_did_not_come_by_a_link', () => {
    device().remember('glim')
    device().forget('glim')

    expect(device().has('glim')).toBe(false)
  })

  it('test_a_browser_that_stores_nothing_remembers_it_for_the_visit', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const visit = device()
    visit.remember('glim')

    expect(visit.has('glim')).toBe(true)
    visit.forget('glim')
    expect(visit.has('glim')).toBe(false)
  })
})
