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
})
