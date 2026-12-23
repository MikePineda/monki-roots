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
      {
        kind: 'with a colour profile and alpha',
        bytes: extendedWebp({ flags: 0x30, before: [webpChunk('ICCP', NOTE)] }),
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
})
