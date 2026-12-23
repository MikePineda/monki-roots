import { readSurnamesAddress, surnamesQuery } from './surnames_address'
import { readSurnamesEntry, surnamesEntryText } from './surnames_entry'
import { surnamesLine } from './surnames_line'

describe('the address of the surnames', () => {
  it('test_a_choice_survives_the_address', () => {
    const choice = { level: 4, pages: 3, people: 2, look: 'table' } as const

    expect(surnamesQuery(choice)).toEqual({ count: '16', pages: '3', people: '2', look: 'table' })
    expect(readSurnamesAddress(surnamesQuery(choice))).toEqual(choice)
  })

  it('test_the_default_is_left_out_and_nonsense_is_the_default', () => {
    const eight = { level: 3, pages: 1, people: 1, look: 'chart' }

    expect(Object.values(surnamesQuery(readSurnamesAddress({})))).toEqual([null, null, null, null])
    for (const value of ['0', '-4', '7', '128', 'glim', ['16'], 16, null]) {
      expect(readSurnamesAddress({ count: value, look: value })).toEqual(eight)
    }
    expect(readSurnamesAddress({ pages: '0', people: '1e3' })).toEqual(eight)
  })

  it('test_what_is_typed_and_what_is_open_travel_in_one_text', () => {
    for (const entry of [
      { text: '', selected: '' },
      { text: 'glim', selected: '' },
      { text: '', selected: 'de la morplington' },
      { text: 'mor', selected: 'de la morplington' },
    ]) {
      expect(readSurnamesEntry(surnamesEntryText(entry))).toEqual(entry)
    }
    // As the link of a fact writes it.
    expect(readSurnamesEntry(' Tarnáblix ')).toEqual({ text: 'Tarnáblix', selected: '' })
  })

  it('test_the_recited_line_leaves_the_gaps_out', () => {
    const surnames = ['Glim', null, 'de la Tarn', 'Glim'].map((surname) => ({ surname }))

    expect(surnamesLine(surnames)).toBe('Glim, de la Tarn, Glim')
    expect(surnamesLine([{ surname: null }])).toBe('')
  })
})
