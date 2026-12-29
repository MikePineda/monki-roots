import { TestBed } from '@angular/core/testing'
import { isDeviceKey } from '../../domain/visitor/device_key_text'
import { DEVICE_KEY_STORAGE, DeviceKey } from './device_key'

/** A page load on the same device. */
const visit = () => {
  TestBed.resetTestingModule()
  return TestBed.inject(DeviceKey)
}

describe('DeviceKey', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('test_the_key_is_made_once_and_kept_for_the_whole_origin', () => {
    const first = visit()
    const key = first.read()

    expect(isDeviceKey(key)).toBe(true)
    expect(key).toHaveLength(43)
    expect(first.read()).toBe(key)
    expect(localStorage.getItem(DEVICE_KEY_STORAGE)).toBe(key)
    expect(Object.keys(localStorage)).toEqual(['monkiroots:device-key'])
    expect(visit().read()).toBe(key)
    expect(first.isKept()).toBe(true)
  })

  it('test_thirty_two_random_bytes_make_it', () => {
    const random = vi.spyOn(crypto, 'getRandomValues')
    const key = visit().read()
    localStorage.clear()

    expect(random).toHaveBeenCalledTimes(1)
    expect(random.mock.calls[0][0]).toHaveLength(32)
    expect(visit().read()).not.toBe(key)
  })

  it('test_nothing_is_made_before_a_key_is_needed', () => {
    const device = visit()

    expect(device.isKept()).toBe(true)
    expect(localStorage.length).toBe(0)
  })

  it('test_a_key_that_another_tab_made_in_between_is_the_key', () => {
    const [here, there] = [visit(), visit()]
    const key = there.read()

    expect(here.read()).toBe(key)
  })

  it('test_something_that_is_no_key_is_replaced', () => {
    localStorage.setItem(DEVICE_KEY_STORAGE, 'too short')
    const key = visit().read()

    expect(isDeviceKey(key)).toBe(true)
    expect(localStorage.getItem(DEVICE_KEY_STORAGE)).toBe(key)
  })

  it('test_blocked_storage_keeps_the_key_for_this_visit_and_says_so', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    const device = visit()
    const key = device.read()

    expect(isDeviceKey(key)).toBe(true)
    expect(device.read()).toBe(key)
    expect(device.isKept()).toBe(false)
    // The next visit starts again: the links made now are not in its list.
    expect(visit().read()).not.toBe(key)
  })

  it('test_storage_that_is_full_keeps_the_key_for_this_visit_too', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })
    const device = visit()

    expect(device.read()).toBe(device.read())
    expect(device.isKept()).toBe(false)
  })
})
