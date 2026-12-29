import { DEVICE_VIEWER_ID, relativeBetweenId } from '../app/domain/tree/device_only_person'
import { rememberedDescendant } from '../app/domain/tree/remembered_viewer'
import { below } from './descendants-of'
import { leftOfTheDevice } from './of-the-device'

describe('what a text has of a device', () => {
  const viewer = below('dad', 2, 'mum')
  const once = encodeURIComponent

  it.each([
    ['as it is', `a${DEVICE_VIEWER_ID}`],
    ['in an address', `/t/glim/mi-gente/abanico/${once(relativeBetweenId(1))}`],
    [
      'as a router writes it',
      '/t/glim/mi-gente/abanico/%20device:between:2'.replace(
        'device:between:2',
        relativeBetweenId(2).trim()
      ),
    ],
    ['inside a way back', `?returnTo=${once(`/t/glim/p/${once(DEVICE_VIEWER_ID)}`)}`],
    ['what is remembered', rememberedDescendant(viewer)],
    [
      'what is remembered, in an attribute',
      `<a title="${rememberedDescendant(viewer).replaceAll('"', '&quot;')}">`,
    ],
    ['what is remembered, in a JSON text', JSON.stringify({ kept: rememberedDescendant(viewer) })],
    ['what is remembered, in an address', `?x=${once(once(rememberedDescendant(viewer)))}`],
    ['what another viewer remembers', rememberedDescendant(below('grandpa', 3))],
  ])('test_an_id_or_what_is_remembered_is_found_%s', (_, text) => {
    expect(leftOfTheDevice(text, viewer)).not.toEqual([])
  })

  it('test_what_a_page_may_say_is_not_taken_for_it', () => {
    const said =
      'You see the tree as a descendant of Íñigo Glimworth. 100% of 2: you, between them.'

    expect(leftOfTheDevice(said, viewer)).toEqual([])
    expect(leftOfTheDevice('/t/glim/p/dad?through=mf&partner=mum', viewer)).toEqual([])
  })
})
