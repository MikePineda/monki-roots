import { DEVICE_KEY_BYTES, deviceKeyText, isDeviceKey } from './device_key_text'

describe('the key of a device as a text', () => {
  it('test_thirty_two_bytes_are_forty_three_letters_the_server_takes', () => {
    const text = deviceKeyText(Uint8Array.from({ length: DEVICE_KEY_BYTES }, (_, at) => at * 8))

    expect(text).toHaveLength(43)
    expect(isDeviceKey(text)).toBe(true)
  })

  it.each([
    [[], ''],
    [[0], 'AA'],
    [[255], '_w'],
    [[251, 255], '-_8'],
    [[77, 97, 110], 'TWFu'],
    [[0, 16, 131, 16, 81, 135], 'ABCDEFGH'],
    [[255, 255, 255, 255], '_____w'],
  ])('test_bytes_%j_are_written_%s_without_padding', (bytes, text) => {
    expect(deviceKeyText(Uint8Array.from(bytes))).toBe(text)
  })

  it('test_it_is_what_the_platform_writes_for_any_bytes', () => {
    for (let length = 0; length <= 40; length++) {
      const bytes = Uint8Array.from({ length }, (_, at) => (at * 37 + length * 11) % 256)

      expect(deviceKeyText(bytes)).toBe(Buffer.from(bytes).toString('base64url'))
    }
  })

  it.each([
    [undefined],
    [null],
    [7],
    [''],
    ['a'.repeat(21)],
    ['a'.repeat(129)],
    [`${'a'.repeat(30)}+`],
    [`${'a'.repeat(30)}=`],
    [`${'a'.repeat(30)} `],
    [['a'.repeat(30)]],
  ])('test_%j_is_not_a_key', (value) => {
    expect(isDeviceKey(value)).toBe(false)
  })

  it('test_the_shortest_and_the_longest_keys_are_keys', () => {
    expect(isDeviceKey('a'.repeat(22))).toBe(true)
    expect(isDeviceKey('a'.repeat(128))).toBe(true)
  })
})
