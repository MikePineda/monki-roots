import { waitingPhrase } from './waiting_phrase'

describe('how long to wait', () => {
  it.each([
    [1, 'waitSeconds.one', '1'],
    [90, 'waitSeconds.other', '90'],
    [91, 'waitMinutes.other', '2'],
  ])('test_%i_seconds', (seconds, key, count) => {
    expect(waitingPhrase('wait', seconds, 'es')).toEqual({ key, params: { count } })
  })
})
