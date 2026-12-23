import { test } from '@japa/runner'
import { DEFAULT_PACK_LIMITS, PortraitPackReader } from '#domain/portrait_pack/portrait_pack_reader'
import { isPortraitPersonId } from '#domain/portrait_pack/portrait_person_id'
import { portraitPack, tarArchive } from '#tests/support/tar_archive'
import { extendedWebp, losslessWebp, webpChunk } from '#tests/support/webp_image'

const image = losslessWebp()

function read(pack: Buffer, limits = {}) {
  const reader = new PortraitPackReader({ ...DEFAULT_PACK_LIMITS, ...limits })
  const portraits = [...reader.read(pack)]
  reader.end()
  return portraits
}

test.group('Portrait pack reader', () => {
  test('test_the_limits_are_the_documented_ones', ({ assert }) => {
    assert.deepEqual(DEFAULT_PACK_LIMITS, {
      maxPortraits: 20_000,
      maxPackBytes: 1_000_000_000,
      maxImageBytes: 300_000,
      maxSide: 1024,
    })
  })

  test('test_an_image_larger_than_the_limits_is_refused', ({ assert }) => {
    const heavy = (bytes: number) =>
      extendedWebp({ before: [webpChunk('ICCP', Buffer.alloc(bytes - extendedWebp().length - 8))] })
    assert.lengthOf(heavy(300_000), 300_000)

    assert.lengthOf(read(portraitPack({ S1: heavy(300_000) })), 1)
    assert.throws(() => read(portraitPack({ S1: heavy(300_002) })), /entry 1: .*300000 bytes/)
    assert.lengthOf(read(portraitPack({ S1: losslessWebp({ width: 1024, height: 1024 }) })), 1)
    for (const size of [{ width: 1025 }, { height: 1025 }]) {
      assert.throws(() => read(portraitPack({ S1: losslessWebp(size) })), /1024 pixels/)
    }
  })

  test('test_a_pack_larger_than_the_limits_is_refused', ({ assert }) => {
    const pack = portraitPack({ S1: image, S2: image })

    assert.lengthOf(read(pack, { maxPortraits: 2, maxPackBytes: pack.length }), 2)
    assert.throws(() => read(pack, { maxPortraits: 1 }), /more than 1 entries/)
    assert.throws(() => read(pack, { maxPackBytes: pack.length - 1 }), /larger than/)
  })

  test('test_an_entry_that_climbs_out_of_the_folder_is_refused: {$self}')
    .with([
      '../S1.webp',
      '..webp',
      'S1/../../S2.webp',
      'folder/S1.webp',
      './S1.webp',
      '/S1.webp',
      '\\S1.webp',
      'S..1.webp',
      '.S1.webp',
      '.webp',
      'S1',
      'S1.WEBP',
      'S1.webp.jpg',
      ' S1.webp',
      'S1 .webp',
      'S1\n.webp',
    ])
    .run(({ assert }, name) => {
      const pack = tarArchive([
        { name: 'S0.webp', bytes: image },
        { name, bytes: image },
      ])

      assert.throws(() => read(pack), /entry 2: its name is not the id/)
    })

  test('test_two_entries_for_one_person_are_refused', ({ assert }) => {
    const entry = { name: 'S1.webp', bytes: image }

    assert.throws(() => read(tarArchive([entry, entry])), /entry 2: the same person/)
  })

  test('test_a_pack_without_portraits_is_refused', ({ assert }) => {
    assert.throws(() => read(tarArchive([])), /no portrait/)
  })

  test('test_an_id_is_any_text_the_import_takes_that_fits_in_a_file_name', ({ assert }) => {
    for (const id of ['S000001', 'a b', '100%', 'what?', '#7', 'ñandú', '人', 'x'.repeat(95)]) {
      assert.isTrue(isPortraitPersonId(id), id)
      assert.equal(read(portraitPack({ [id]: image }))[0].personId, id)
    }
    for (const id of ['', ' a', 'a\u00a0', 'a/b', 'a\u0000b', 'x'.repeat(96), 'ñ'.repeat(48), 7]) {
      assert.isFalse(isPortraitPersonId(id), String(id))
    }
  })
})
