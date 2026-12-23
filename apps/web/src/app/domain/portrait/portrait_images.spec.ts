import { portraitImages } from './portrait_images'

const entry = (personId: string) => ({ personId, version: '0123abcd', width: 400, height: 500 })

describe('portraitImages', () => {
  it('test_the_address_of_an_image_has_its_version', () => {
    expect(portraitImages('glim', [entry('dad')]).get('dad')).toEqual({
      src: '/api/v1/trees/glim/portraits/dad?v=0123abcd',
      width: 400,
      height: 500,
    })
  })

  it.each([
    ['José 1', 'Jos%C3%A9%201'],
    ['a?b#c&d', 'a%3Fb%23c%26d'],
    // Looks encoded already: it is the id itself, so its own sign is encoded.
    ['100%25', '100%2525'],
  ])('test_the_id_is_percent_encoded_once: %s', (personId, encoded) => {
    const image = portraitImages('glim', [entry(personId)]).get(personId)

    expect(image?.src).toBe(`/api/v1/trees/glim/portraits/${encoded}?v=0123abcd`)
  })

  it('test_somebody_outside_the_index_has_no_address', () => {
    const images = portraitImages('glim', [entry('dad')])

    for (const personId of ['mum', 'DAD', ' dad', '', 'constructor']) {
      expect(images.get(personId), personId).toBeUndefined()
    }
    expect(portraitImages('glim', []).size).toBe(0)
  })

  it('test_an_entry_that_can_have_no_address_is_left_out_and_the_others_stand', () => {
    const bad = ['', '.', '..', '../unlock', 'a\\b', '\ud800'].map((personId) => ({
      ...entry('mum'),
      personId,
    }))
    const versions = ['', '../x', '\ud800'].map((version) => ({ ...entry('mum'), version }))

    expect([...portraitImages('glim', [...bad, entry('dad'), ...versions]).keys()]).toEqual(['dad'])
  })
})
