import { PendingTasks } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { NavigationEnd, Router, Scroll } from '@angular/router'
import { Subject } from 'rxjs'
import { PLACE_KEY } from './kept_place'
import { ScrollReturn } from './scroll_return'

const SCREEN = 800

describe('ScrollReturn', () => {
  let events: Subject<unknown>
  let resized: () => void
  let watching: boolean
  let height: number
  const scrollTo = vi.fn()

  beforeEach(() => {
    vi.useFakeTimers()
    scrollTo.mockClear()
    events = new Subject()
    watching = false
    height = SCREEN
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized = () => {
            if (watching) callback()
          }
        }
        observe = () => (watching = true)
        disconnect = () => (watching = false)
      }
    )
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(SCREEN)
    vi.spyOn(window, 'scrollTo').mockImplementation(scrollTo)
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockImplementation(() => height)
    TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: { events } }] })
    TestBed.inject(ScrollReturn)
  })

  afterEach(() => {
    TestBed.resetTestingModule()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const arriveAt = (top: number | null) =>
    events.next(new Scroll(new NavigationEnd(2, '/', '/'), top === null ? null : [0, top], null))
  const growTo = (total: number) => {
    height = total
    resized()
  }
  const wait = (milliseconds: number) => vi.advanceTimersByTimeAsync(milliseconds)

  it('test_a_page_that_is_still_loading_is_waited_for_however_long_it_takes', async () => {
    const loaded = TestBed.inject(PendingTasks).add()
    arriveAt(3000)
    await wait(10_000)
    growTo(2000)
    await wait(10_000)
    expect(scrollTo).not.toHaveBeenCalled()

    growTo(3000 + SCREEN)

    expect(scrollTo).toHaveBeenCalledExactlyOnceWith(0, 3000)
    loaded()
  })

  it('test_what_arrives_above_the_reader_does_not_leave_them_somewhere_else', async () => {
    const loaded = TestBed.inject(PendingTasks).add()
    arriveAt(3000)
    growTo(3000 + SCREEN)
    // The first list comes after the second one, and the browser moves the page along.
    growTo(9000 + SCREEN)

    expect(scrollTo).toHaveBeenCalledTimes(2)
    expect(scrollTo).toHaveBeenLastCalledWith(0, 3000)
    loaded()
  })

  it('test_a_reader_who_moves_after_landing_is_left_where_they_are', async () => {
    const loaded = TestBed.inject(PendingTasks).add()
    arriveAt(3000)
    growTo(3000 + SCREEN)
    expect(scrollTo).toHaveBeenCalledTimes(1)

    window.dispatchEvent(new Event('wheel'))
    growTo(9000 + SCREEN)
    loaded()
    await wait(3000)
    growTo(12_000 + SCREEN)

    expect(scrollTo).toHaveBeenCalledTimes(1)
  })

  it('test_a_list_that_comes_long_after_everything_was_there_moves_nobody', async () => {
    const loaded = TestBed.inject(PendingTasks).add()
    arriveAt(3000)
    growTo(3000 + SCREEN)
    loaded()
    await wait(2100)
    const before = scrollTo.mock.calls.length
    growTo(9000 + SCREEN)

    expect(watching).toBe(false)
    expect(scrollTo).toHaveBeenCalledTimes(before)
  })

  it('test_a_page_that_came_back_shorter_goes_as_near_as_it_can_once_all_of_it_is_there', async () => {
    const loaded = TestBed.inject(PendingTasks).add()
    arriveAt(3000)
    growTo(2500 + SCREEN)
    await wait(10_000)
    expect(scrollTo).not.toHaveBeenCalled()

    loaded()
    await wait(100)

    // The browser stops at the foot of the page.
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith(0, 3000)
  })

  it('test_the_wait_ends_some_time_after_everything_is_there', async () => {
    const loaded = TestBed.inject(PendingTasks).add()
    arriveAt(3000)
    await wait(10_000)
    loaded()
    await wait(1900)
    expect(watching).toBe(true)
    await wait(200)

    expect(watching).toBe(false)
  })

  it.each(['wheel', 'touchstart', 'pointerdown', 'keydown'])(
    'test_whoever_moves_while_the_page_loads_decides: %s',
    async (touch) => {
      const loaded = TestBed.inject(PendingTasks).add()
      arriveAt(3000)
      expect(watching).toBe(true)
      window.dispatchEvent(new Event(touch))
      growTo(3000 + SCREEN)
      loaded()
      await wait(3000)

      expect(scrollTo).not.toHaveBeenCalled()
    }
  )

  describe('after the app loaded the page again', () => {
    const arrive = (id: number) =>
      events.next(new Scroll(new NavigationEnd(id, '/', '/'), null, null))

    beforeEach(() => {
      TestBed.resetTestingModule()
      sessionStorage.setItem(PLACE_KEY, '3000')
      TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: { events } }] })
      TestBed.inject(ScrollReturn)
      height = 3000 + SCREEN
    })

    it('test_the_reader_is_brought_back_to_their_place_once', async () => {
      arrive(1)
      await wait(100)
      expect(scrollTo).toHaveBeenLastCalledWith(0, 3000)
      expect(sessionStorage.getItem(PLACE_KEY)).toBeNull()

      scrollTo.mockClear()
      arrive(2)
      await wait(100)
      expect(scrollTo).not.toHaveBeenCalled()
    })

    it('test_a_later_page_does_not_get_the_place_of_the_first', async () => {
      // The first page was one outside a tree, where nobody asked for the place.
      arrive(2)
      await wait(100)

      expect(scrollTo).not.toHaveBeenCalled()
    })
  })

  it('test_the_wait_of_one_page_does_not_reach_the_next_one', async () => {
    const loaded = TestBed.inject(PendingTasks).add()
    arriveAt(3000)
    arriveAt(null)
    growTo(3000 + SCREEN)
    loaded()
    await wait(3000)

    expect(scrollTo).not.toHaveBeenCalled()
  })
})
