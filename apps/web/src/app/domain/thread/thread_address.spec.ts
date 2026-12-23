import { readThreadAddress, threadQuery, type ThreadChoice } from './thread_address'

describe('thread address', () => {
  it('test_a_choice_survives_the_address', () => {
    const choices: ThreadChoice[] = [
      { grandparent: 'fathersFather', ranking: 'total', line: 0 },
      { grandparent: 'fathersMother', ranking: 'documented', line: 4 },
      { grandparent: 'mothersMother', ranking: 'total', line: 1 },
      { grandparent: null, ranking: 'documented', line: 0 },
    ]
    for (const choice of choices) expect(readThreadAddress(threadQuery(choice))).toEqual(choice)
  })

  it('test_the_address_says_positions_and_leaves_the_defaults_out', () => {
    expect(threadQuery({ grandparent: 'mothersFather', ranking: 'documented', line: 2 })).toEqual({
      grandparent: '3',
      ranking: 'documented',
      line: '3',
    })
    expect(threadQuery({ grandparent: null, ranking: 'total', line: 0 })).toEqual({
      grandparent: null,
      ranking: null,
      line: null,
    })
  })

  it('test_an_address_that_makes_no_sense_is_the_default', () => {
    const fallback = { grandparent: null, ranking: 'total', line: 0 }

    expect(readThreadAddress({})).toEqual(fallback)
    for (const odd of ['0', '5', '-1', '1.5', 'x', '', '__proto__', '1e9', ['1', '2'], null]) {
      const query = { grandparent: odd, ranking: odd, line: odd === '5' ? '0' : odd }
      expect(readThreadAddress(query), String(odd)).toEqual(fallback)
    }
  })
})
