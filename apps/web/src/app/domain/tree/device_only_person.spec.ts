import {
  DEVICE_VIEWER_ID,
  deviceOnlyKind,
  isDeviceOnly,
  relativeBetweenId,
  shareablePersonId,
} from './device_only_person'

describe('persons that exist on this device only', () => {
  it('test_a_device_only_id_can_never_be_the_id_of_an_imported_person', () => {
    // An import takes every id without the spaces around it.
    for (const id of [DEVICE_VIEWER_ID, relativeBetweenId(1), relativeBetweenId(2)]) {
      expect(id.trim()).not.toBe(id)
      expect(isDeviceOnly(id)).toBe(true)
    }
    expect(new Set([DEVICE_VIEWER_ID, relativeBetweenId(1), relativeBetweenId(2)]).size).toBe(3)
  })

  it('test_the_viewer_is_told_apart_from_the_relatives_in_between', () => {
    expect(deviceOnlyKind(DEVICE_VIEWER_ID)).toBe('viewer')
    expect(deviceOnlyKind(relativeBetweenId(1))).toBe('between')
    expect(deviceOnlyKind(relativeBetweenId(2))).toBe('between')
  })

  it.each(['p7', 'device:you', 'a b', 'KW-71'])(
    'test_a_person_of_the_tree_is_not_device_only: %s',
    (id) => {
      expect(deviceOnlyKind(id)).toBeNull()
      expect(shareablePersonId(id)).toBe(id)
    }
  )

  it('test_an_id_that_no_import_gives_is_never_shareable_whoever_made_it', () => {
    for (const id of [DEVICE_VIEWER_ID, relativeBetweenId(2), ' anything else']) {
      expect(shareablePersonId(id)).toBeNull()
    }
  })
})
