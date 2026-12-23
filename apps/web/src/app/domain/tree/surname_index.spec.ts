import { smallTree } from '@monkiroots/shared/testing'
import { buildSurnameIndex, commonSurnames, similarSurnames } from './surname_index'

const surnames = ['Montefrío', 'Montefrío', 'MONTEFRIO', 'Altacumbre', 'Altacumbre', 'Peñaluz', '']
const index = buildSurnameIndex(
  smallTree(Object.fromEntries(surnames.map((surname, at) => [`p${at}`, { surname }]))).persons
)

describe('surname index', () => {
  it('test_common_surnames_join_spellings_and_leave_blanks_out', () => {
    expect(commonSurnames(index, 5)).toEqual([
      { surname: 'Montefrío', count: 3 },
      { surname: 'Altacumbre', count: 2 },
      { surname: 'Peñaluz', count: 1 },
    ])
    expect(commonSurnames(index, 1)).toHaveLength(1)
  })

  it('test_a_misspelled_surname_finds_the_nearest_ones', () => {
    const similar = (text: string) => similarSurnames(index, text, 3).map(({ surname }) => surname)

    expect(similar('Montefrido')).toEqual(['Montefrío'])
    expect(similar('aldara penalus')).toEqual(['Peñaluz'])
    expect(similar('zzz')).toEqual([])
    expect(similar('m')).toEqual([])
  })
})
