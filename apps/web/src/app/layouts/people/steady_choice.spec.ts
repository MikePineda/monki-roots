import { signal } from '@angular/core'
import { steadyChoice } from './steady_choice'

describe('steadyChoice', () => {
  it('test_the_one_before_stays_until_the_next_answer_and_goes_with_the_choice', () => {
    const isChosen = signal(false)
    const answer = signal<string | null>(null)
    const shown = steadyChoice(isChosen, answer)
    expect(shown()).toBeNull()

    isChosen.set(true)
    expect(shown()).toBeNull()
    answer.set('Zelpha')
    expect(shown()).toBe('Zelpha')
    answer.set(null)
    expect(shown()).toBe('Zelpha')
    answer.set('Krellan')
    expect(shown()).toBe('Krellan')

    isChosen.set(false)
    expect(shown()).toBeNull()
  })
})
