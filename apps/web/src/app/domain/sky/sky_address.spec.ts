import { readSkyAddress, skyQuery } from './sky_address'

describe('the address of the star chart', () => {
  it('test_what_is_chosen_survives_the_address', () => {
    const choice = { look: 'table', open: 3, from: 12, pages: 2 } as const
    expect(skyQuery(choice)).toEqual({ look: 'table', open: '3', from: '12', pages: '2' })
    expect(readSkyAddress(skyQuery(choice))).toEqual(choice)
  })

  it('test_the_default_leaves_the_address_clean', () => {
    const choice = readSkyAddress({})
    expect(choice).toEqual({ look: 'chart', open: null, from: null, pages: 1 })
    expect(Object.values(skyQuery(choice))).toEqual([null, null, null, null])
  })

  it.each([
    [{ look: 'stars', open: '9', from: '-1', pages: '0' }],
    [{ look: 7, open: 'Glim', from: '1e3', pages: '99999' }],
    [{ look: ['table'], open: ['1'], from: {}, pages: '' }],
  ])('test_an_address_that_makes_no_sense_is_the_default: %j', (query) => {
    expect(readSkyAddress(query)).toEqual(readSkyAddress({}))
  })
})
