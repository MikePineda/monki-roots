import { TestBed } from '@angular/core/testing'
import { CLOCK } from '../clock'
import { UNTOUCHED_FOR_MS, UntouchedPage } from './untouched_page'

describe('UntouchedPage', () => {
  let now: number

  const load = () => {
    TestBed.configureTestingModule({
      providers: [{ provide: CLOCK, useValue: () => new Date(now) }],
    })
    const page = TestBed.inject(UntouchedPage)
    page.start()
    return page
  }

  beforeEach(() => (now = 1_000))

  it('test_a_page_is_untouched_for_a_short_time_only', () => {
    const page = load()
    now += UNTOUCHED_FOR_MS - 1
    expect(page.isUntouched()).toBe(true)
    now += 1

    expect(page.isUntouched()).toBe(false)
  })

  it.each(['pointerdown', 'touchstart', 'wheel', 'keydown'])(
    'test_one_touch_is_enough: %s',
    (touch) => {
      const page = load()
      // Also where the page keeps the event to itself.
      const button = document.body.appendChild(document.createElement('button'))
      button.addEventListener(touch, (event) => event.stopPropagation())
      button.dispatchEvent(new Event(touch, { bubbles: true }))
      button.remove()

      expect(page.isUntouched()).toBe(false)
    }
  )

  it('test_the_scroll_of_the_app_itself_is_no_touch', () => {
    const page = load()
    window.dispatchEvent(new Event('scroll'))

    expect(page.isUntouched()).toBe(true)
  })
})
