import { DEVICE_VIEWER_ID, relativeBetweenId } from '../tree/device_only_person'
import { familyAlbum } from './family_album'

/** A fan of three generations, from who is at each position: 1 is the viewer. */
function fan(at: Record<number, string>) {
  const persons = Object.values(at).map((id) => ({ id }))
  const person = Array.from({ length: 15 }, (_, i) => Object.keys(at).indexOf(String(i + 1)))
  return { person, persons }
}
const ids = (places: readonly { person: { id: string } | null }[]) =>
  places.map(({ person }) => person?.id ?? null)

describe('familyAlbum', () => {
  it('test_the_album_is_the_viewer_the_parents_and_the_four_grandparents_in_their_places', () => {
    const album = familyAlbum(
      fan({ 1: 'me', 2: 'dad', 3: 'mum', 4: 'ff', 5: 'fm', 6: 'mf', 7: 'mm', 8: 'old' })
    )

    expect(album.viewer).toEqual({ position: 1, person: { id: 'me' } })
    expect(ids(album.parents)).toEqual(['dad', 'mum'])
    expect(ids(album.grandparents)).toEqual(['ff', 'fm', 'mf', 'mm'])
    // Who is above somebody of the tree is in the fan and on the tree, not here.
    expect(album.beyond).toBeNull()
  })

  it('test_nobody_in_a_place_leaves_the_place', () => {
    const album = familyAlbum(fan({ 1: 'me', 3: 'mum', 7: 'mm' }))

    expect(ids(album.parents)).toEqual([null, 'mum'])
    expect(ids(album.grandparents)).toEqual([null, null, null, 'mm'])
    expect(album.grandparents.map(({ position }) => position)).toEqual([4, 5, 6, 7])
  })

  it('test_whoever_exists_on_the_device_only_is_nobody_of_the_tree', () => {
    const album = familyAlbum(
      fan({ 1: DEVICE_VIEWER_ID, 3: relativeBetweenId(1), 6: 'grandpa', 7: 'grandma' })
    )

    expect(album.viewer.person).toBeNull()
    expect(ids(album.parents)).toEqual([null, null])
    expect(ids(album.grandparents)).toEqual([null, null, 'grandpa', 'grandma'])
  })

  it('test_a_great_grandchild_sees_the_couple_the_tree_has_above_the_relatives_in_between', () => {
    const album = familyAlbum(
      fan({
        ...{ 1: DEVICE_VIEWER_ID, 2: relativeBetweenId(1), 5: relativeBetweenId(2) },
        ...{ 10: 'grandpa' },
      })
    )

    expect(ids(album.grandparents)).toEqual([null, null, null, null])
    expect(album.beyond?.over).toBe(5)
    expect(album.beyond?.people).toEqual([
      { position: 10, person: { id: 'grandpa' } },
      { position: 11, person: null },
    ])
  })
})
