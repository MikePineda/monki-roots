import { catalogText } from '../../../testing/catalog-text'
import { DEVICE_VIEWER_ID, relativeBetweenId } from './device_only_person'
import { namePlaceholderKey } from './name_placeholder'
import { isSaidToLive } from './said_to_live'

const said = (id: string, living: boolean, language: 'es' | 'en' = 'es') =>
  catalogText({ key: namePlaceholderKey({ id, living }), params: {} }, language)

describe('whoever has no name to show', () => {
  it('test_a_person_of_the_tree_without_a_name_is_a_living_relative_or_has_no_name', () => {
    expect([said('dad', true), said('dad', false)]).toEqual(['Familiar vivo', 'Sin nombre'])
  })

  it('test_the_viewer_of_the_device_is_you_and_the_relative_in_between_is_never_named', () => {
    expect([said(DEVICE_VIEWER_ID, true), said(DEVICE_VIEWER_ID, true, 'en')]).toEqual([
      ...['Tú', 'You'],
    ])
    for (const between of [relativeBetweenId(1), relativeBetweenId(2)]) {
      expect([said(between, true), said(between, true, 'en')]).toEqual([
        'Un familiar que no está en el árbol',
        'A relative who is not in the tree',
      ])
    }
  })

  it('test_nobody_says_that_the_relative_in_between_is_alive', () => {
    expect(isSaidToLive({ id: relativeBetweenId(1), living: true })).toBe(false)
    expect(isSaidToLive({ id: DEVICE_VIEWER_ID, living: true })).toBe(true)
    expect(isSaidToLive({ id: 'dad', living: true })).toBe(true)
    expect(isSaidToLive({ id: 'dad', living: false })).toBe(false)
  })
})
