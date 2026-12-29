import { TestBed } from '@angular/core/testing'
import { PagesMet } from './pages_met'

describe('PagesMet', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  const fresh = () => {
    TestBed.resetTestingModule()
    return TestBed.inject(PagesMet)
  }

  it('test_a_page_is_new_once_on_a_device', () => {
    expect(fresh().meet('thread')).toBe(true)
    const later = fresh()
    expect(later.meet('thread')).toBe(false)
    expect(later.meet('lineEnds')).toBe(true)
  })

  it('test_a_page_is_found_again_as_it_was_left', () => {
    const pages = fresh()
    expect(pages.wasLeftOpen('thread')).toBe(false)
    pages.leave('thread', true)
    expect(pages.wasLeftOpen('thread')).toBe(true)
    pages.leave('thread', false)
    expect(pages.wasLeftOpen('thread')).toBe(false)
  })

  it('test_a_device_that_keeps_nothing_still_remembers_during_the_visit', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const pages = fresh()

    expect([pages.meet('thread'), pages.meet('thread')]).toEqual([true, false])
  })
})
