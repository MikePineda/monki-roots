import { test } from '@japa/runner'
import { readWebpHeader } from '#domain/portrait_pack/webp_header'
import {
  extendedWebp,
  JPEG,
  lossyWebp,
  losslessWebp,
  webpChunk,
  webpFile,
} from '#tests/support/webp_image'

const NOTE = Buffer.from('note')

test.group('WebP header', () => {
  test('test_a_still_image_tells_its_size: {kind}')
    .with([
      { kind: 'lossless', bytes: losslessWebp({ width: 1024, height: 3 }), size: [1024, 3] },
      { kind: 'lossy', bytes: lossyWebp({ width: 300, height: 400 }), size: [300, 400] },
      { kind: 'extended', bytes: extendedWebp({ width: 16384, height: 2 }), size: [16384, 2] },
      { kind: 'extended with alpha', bytes: extendedWebp({ flags: 0x10 }), size: [1, 1] },
      {
        kind: 'lossy with an alpha chunk',
        bytes: extendedWebp({ flags: 0x10, before: [webpChunk('ALPH', NOTE)], lossy: true }),
        size: [1, 1],
      },
    ])
    .run(({ assert }, { bytes, size }) => {
      assert.deepEqual(readWebpHeader(bytes), { ok: true, width: size[0], height: size[1] })
    })

  test('test_an_image_that_breaks_a_rule_is_refused: {kind}')
    .with([
      { kind: 'nothing', bytes: Buffer.alloc(0), reason: 'not_webp' },
      { kind: 'a JPEG', bytes: JPEG, reason: 'not_webp' },
      {
        kind: 'an EXIF chunk',
        bytes: extendedWebp({ after: [webpChunk('EXIF', NOTE)] }),
        reason: 'exif',
      },
      { kind: 'an EXIF flag', bytes: extendedWebp({ flags: 0x08 }), reason: 'exif' },
      {
        kind: 'an XMP chunk',
        bytes: extendedWebp({ after: [webpChunk('XMP ', NOTE)] }),
        reason: 'xmp',
      },
      { kind: 'an XMP flag', bytes: extendedWebp({ flags: 0x04 }), reason: 'xmp' },
      { kind: 'an animation flag', bytes: extendedWebp({ flags: 0x02 }), reason: 'animated' },
      {
        kind: 'a frame',
        bytes: extendedWebp({ after: [webpChunk('ANMF', NOTE)] }),
        reason: 'animated',
      },
      {
        kind: 'EXIF without the extended header',
        bytes: webpFile(losslessWebp().subarray(12), webpChunk('EXIF', NOTE)),
        reason: 'exif',
      },
      {
        kind: 'a chunk nobody knows',
        bytes: extendedWebp({ after: [webpChunk('exif', NOTE)] }),
        reason: 'unknown_chunk',
      },
      {
        kind: 'a chunk named like a prototype',
        bytes: extendedWebp({ after: [webpChunk('__pr', NOTE)] }),
        reason: 'unknown_chunk',
      },
      {
        kind: 'bytes after the end',
        bytes: Buffer.concat([losslessWebp(), NOTE]),
        reason: 'damaged',
      },
      { kind: 'a cut file', bytes: losslessWebp().subarray(0, 24), reason: 'damaged' },
      {
        kind: 'a chunk that does not fit',
        bytes: webpFile(webpChunk('VP8L', NOTE).subarray(0, 10)),
        reason: 'damaged',
      },
      { kind: 'no chunk', bytes: webpFile(), reason: 'damaged' },
      {
        kind: 'no picture',
        bytes: webpFile(webpChunk('VP8X', Buffer.alloc(10))),
        reason: 'damaged',
      },
      {
        kind: 'two pictures',
        bytes: extendedWebp({ after: [webpChunk('VP8L', NOTE)] }),
        reason: 'damaged',
      },
      {
        kind: 'a picture without a header',
        bytes: webpFile(webpChunk('VP8L', NOTE)),
        reason: 'damaged',
      },
      { kind: 'a lossy picture of no width', bytes: lossyWebp({ width: 0 }), reason: 'damaged' },
      {
        kind: 'a canvas that hides the size of the picture',
        bytes: extendedWebp({ width: 9000, height: 9000, canvas: { width: 10, height: 10 } }),
        reason: 'damaged',
      },
    ])
    .run(({ assert }, { bytes, reason }) => {
      assert.deepEqual(readWebpHeader(bytes), { ok: false, reason: reason as never })
    })

  const ALPHA = webpChunk('ALPH', NOTE)
  const PICTURE = losslessWebp().subarray(12)
  const LOSSY = lossyWebp().subarray(12)
  const header = (bytes: number) => webpChunk('VP8X', Buffer.alloc(bytes))
  const withByte = (bytes: Buffer, at: number, value: number) => {
    const copy = Buffer.from(bytes)
    copy[at] = value
    return copy
  }

  test('test_nothing_can_hide_next_to_the_picture: {kind}')
    .with([
      {
        kind: 'a colour profile',
        bytes: extendedWebp({ flags: 0x20, before: [webpChunk('ICCP', NOTE)] }),
        reason: 'colour_profile',
      },
      {
        kind: 'a colour profile nobody announced',
        bytes: extendedWebp({ before: [webpChunk('ICCP', NOTE)] }),
        reason: 'colour_profile',
      },
      {
        kind: 'a flag for a colour profile that is not there',
        bytes: extendedWebp({ flags: 0x20 }),
        reason: 'colour_profile',
      },
      { kind: 'reserved flag 0x01', bytes: extendedWebp({ flags: 0x01 }), reason: 'damaged' },
      { kind: 'reserved flag 0x40', bytes: extendedWebp({ flags: 0x40 }), reason: 'damaged' },
      { kind: 'reserved flag 0x80', bytes: extendedWebp({ flags: 0x80 }), reason: 'damaged' },
      { kind: 'reserved byte 1', bytes: withByte(extendedWebp(), 21, 1), reason: 'damaged' },
      { kind: 'reserved byte 2', bytes: withByte(extendedWebp(), 22, 1), reason: 'damaged' },
      { kind: 'reserved byte 3', bytes: withByte(extendedWebp(), 23, 1), reason: 'damaged' },
      {
        kind: 'alpha beside a lossless picture',
        bytes: extendedWebp({ flags: 0x10, before: [ALPHA] }),
        reason: 'damaged',
      },
      {
        kind: 'alpha nobody announced',
        bytes: extendedWebp({ before: [ALPHA], lossy: true }),
        reason: 'damaged',
      },
      {
        kind: 'alpha after the picture',
        bytes: extendedWebp({ flags: 0x10, after: [ALPHA], lossy: true }),
        reason: 'damaged',
      },
      {
        kind: 'the same chunk twice',
        bytes: extendedWebp({ flags: 0x10, before: [ALPHA, ALPHA], lossy: true }),
        reason: 'damaged',
      },
      {
        kind: 'two extended headers',
        bytes: extendedWebp({ before: [header(10)] }),
        reason: 'damaged',
      },
      { kind: 'alpha in the simple format', bytes: webpFile(ALPHA, LOSSY), reason: 'damaged' },
      {
        kind: 'a header after the picture',
        bytes: webpFile(PICTURE, header(10)),
        reason: 'damaged',
      },
      { kind: 'a short extended header', bytes: webpFile(header(8), PICTURE), reason: 'damaged' },
      { kind: 'a long extended header', bytes: webpFile(header(12), PICTURE), reason: 'damaged' },
      {
        kind: 'a pad byte that says something',
        bytes: withByte(losslessWebp(), losslessWebp().length - 1, 7),
        reason: 'damaged',
      },
    ])
    .run(({ assert }, { bytes, reason }) => {
      assert.deepEqual(readWebpHeader(bytes), { ok: false, reason: reason as never })
    })

  test('test_a_picture_with_a_wrong_header_is_refused: {kind}')
    .with([
      { kind: 'lossless signature', bytes: withByte(losslessWebp(), 20, 0x2e) },
      // The version is in the three highest bits of the size.
      { kind: 'lossless version 1', bytes: withByte(losslessWebp(), 24, 0x30) },
      { kind: 'lossless version 4', bytes: withByte(losslessWebp(), 24, 0x90) },
      { kind: 'a lossy frame that is no key frame', bytes: withByte(lossyWebp(), 20, 0x11) },
      { kind: 'start code, first byte', bytes: withByte(lossyWebp(), 23, 0) },
      { kind: 'start code, second byte', bytes: withByte(lossyWebp(), 24, 0) },
      { kind: 'start code, third byte', bytes: withByte(lossyWebp(), 25, 0) },
      { kind: 'a lossy picture of no height', bytes: lossyWebp({ height: 0 }) },
    ])
    .run(({ assert }, { bytes }) => {
      assert.deepEqual(readWebpHeader(bytes), { ok: false, reason: 'damaged' })
    })
})
