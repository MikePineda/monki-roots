import { TestBed } from '@angular/core/testing'
import { waitingAnswerKey, WaitingAnswers } from './waiting_answers'

const visit = () => {
  TestBed.resetTestingModule()
  return TestBed.inject(WaitingAnswers)
}

describe('WaitingAnswers', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('test_an_answer_waits_under_the_key_of_its_tree_across_visits', () => {
    visit().write('glim', '{"a":1}')

    expect(waitingAnswerKey('glim')).toBe('monkiroots:visitor-answer:glim')
    expect(localStorage.getItem('monkiroots:visitor-answer:glim')).toBe('{"a":1}')
    expect(visit().read('glim')).toBe('{"a":1}')
    expect(visit().read('other')).toBeNull()
  })

  it('test_the_last_answer_replaces_the_one_before', () => {
    const waiting = visit()
    waiting.write('glim', 'first')
    waiting.write('glim', 'second')

    expect(waiting.read('glim')).toBe('second')
    expect(localStorage.length).toBe(1)
  })

  it('test_deleting_leaves_nothing_of_that_tree_and_everything_of_the_others', () => {
    const waiting = visit()
    waiting.write('glim', 'one')
    waiting.write('other', 'two')
    waiting.delete('glim')

    expect(waiting.read('glim')).toBeNull()
    expect(Object.keys(localStorage)).toEqual(['monkiroots:visitor-answer:other'])
  })

  it('test_blocked_storage_keeps_the_answer_for_this_visit', () => {
    for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new DOMException('Blocked', 'SecurityError')
      })
    }
    const waiting = visit()
    waiting.write('glim', 'kept')

    expect(waiting.read('glim')).toBe('kept')
    waiting.delete('glim')
    expect(waiting.read('glim')).toBeNull()
    expect(visit().read('glim')).toBeNull()
  })

  it('test_what_one_tree_keeps_in_memory_is_not_of_another_tree', () => {
    for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new DOMException('Blocked', 'SecurityError')
      })
    }
    const waiting = visit()
    waiting.write('glim', 'of glim')

    expect(waiting.read('other')).toBeNull()
    waiting.write('other', 'of other')
    expect([waiting.read('glim'), waiting.read('other')]).toEqual(['of glim', 'of other'])
    waiting.delete('other')
    expect([waiting.read('glim'), waiting.read('other')]).toEqual(['of glim', null])
  })

  it('test_an_answer_the_storage_does_not_take_removes_the_older_one_it_has', () => {
    const waiting = visit()
    waiting.write('glim', 'older')
    waiting.write('other', 'of another tree')
    // The storage fills between the two answers.
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })
    waiting.write('glim', 'newer')

    expect(waiting.read('glim')).toBe('newer')
    // The next start finds nothing to send, and never the older answer.
    expect(localStorage.getItem(waitingAnswerKey('glim'))).toBeNull()
    expect(visit().read('glim')).toBeNull()
    expect(visit().read('other')).toBe('of another tree')
    // With room again the newest one is saved as before.
    full.mockRestore()
    waiting.write('glim', 'newest')
    expect(visit().read('glim')).toBe('newest')
  })
})
