import { fanQuery, readFanAddress } from './fan_address'

describe('the address of the fan', () => {
  it('test_a_plain_address_is_the_default_choice', () => {
    const choice = readFanAddress({})

    expect(choice).toEqual({
      ...{ colour: 'grandparent', look: 'chart', place: null, country: 0 },
      // The list opens on the grandparents.
      generation: 2,
    })
    expect(Object.values(fanQuery(choice))).toEqual([null, null, null, null, null])
  })

  it('test_a_choice_survives_the_trip_through_the_address', () => {
    const choice = {
      colour: 'country',
      look: 'table',
      place: 9,
      country: 2,
      generation: 0,
    } as const
    const query = fanQuery(choice)

    expect(query).toEqual({ colour: 'country', look: 'table', place: '9', country: '3', gen: '0' })
    expect(readFanAddress(query)).toEqual(choice)
  })

  it('test_what_makes_no_sense_is_the_default', () => {
    const odd = { colour: 'constructor', look: 'x', place: '-3', country: ['2'], gen: 'x' }

    expect(readFanAddress(odd)).toEqual(readFanAddress({}))
  })
})
