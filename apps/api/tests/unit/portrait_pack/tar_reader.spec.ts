import { test } from '@japa/runner'
import { TarReader } from '#domain/portrait_pack/tar_reader'
import { tarArchive } from '#tests/support/tar_archive'
import type { TarEntry } from '#tests/support/tar_archive'

const DRINK = Buffer.from('fizzy tea')

function filesOf(archive: Buffer, chunkBytes = archive.length) {
  const reader = new TarReader(5000)
  const files = []
  for (let at = 0; at < archive.length; at += chunkBytes) {
    files.push(...reader.read(archive.subarray(at, at + chunkBytes)))
  }
  reader.end()
  return files.map(({ number, name, bytes }) => ({ number, name, bytes: Buffer.from(bytes) }))
}

test.group('Tar reader', () => {
  test('test_an_archive_in_parts_of_{$self}_bytes_gives_its_files')
    .with([1, 7, 512, 100_000])
    .run(({ assert }, chunkBytes) => {
      const block = Buffer.alloc(512, 7)
      const long = Buffer.alloc(3000, 'z')
      const archive = tarArchive(
        [
          { name: 'ñandú 1', bytes: DRINK },
          { name: 'n'.repeat(100), bytes: block },
          { name: 'empty' },
          { name: 'old', type: '\0', bytes: long },
        ],
        20
      )

      assert.deepEqual(filesOf(archive, chunkBytes), [
        { number: 1, name: 'ñandú 1', bytes: DRINK },
        { number: 2, name: 'n'.repeat(100), bytes: block },
        { number: 3, name: 'empty', bytes: Buffer.alloc(0) },
        { number: 4, name: 'old', bytes: long },
      ])
    })

  const good: TarEntry = { name: 'fizz', bytes: DRINK }
  test('test_an_entry_that_breaks_a_rule_is_refused_by_its_number: {kind}')
    .with([
      { kind: 'a wrong checksum', entry: { ...good, checksum: 1 }, rule: /header is damaged/ },
      { kind: 'the format of GNU tar', entry: { ...good, magic: 'ustar  \0' }, rule: /ustar/ },
      { kind: 'a folder', entry: { name: 'fizz/', type: '5' }, rule: /regular file/ },
      { kind: 'a symbolic link', entry: { name: 'fizz', type: '2' }, rule: /regular file/ },
      { kind: 'a hard link', entry: { name: 'fizz', type: '1' }, rule: /regular file/ },
      { kind: 'an extended header', entry: { ...good, type: 'x' }, rule: /regular file/ },
      { kind: 'a long name', entry: { ...good, type: 'L' }, rule: /too long/ },
      { kind: 'a name in two parts', entry: { ...good, prefix: 'folder' }, rule: /too long/ },
      { kind: 'a NUL in the name', entry: { ...good, name: 'fizz\0/etc' }, rule: /NUL/ },
      { kind: 'a name that is no text', entry: { name: Buffer.from([0xff]) }, rule: /UTF-8/ },
      {
        kind: 'a binary size',
        entry: { ...good, size: '\x80\0\0\0\0\0\0\0\0\0\0\x09' },
        rule: /size/,
      },
      { kind: 'a negative size', entry: { ...good, size: '-0000000011\0' }, rule: /size/ },
      { kind: 'a huge size', entry: { ...good, size: '77777777777\0' }, rule: /larger than 5000/ },
    ])
    .run(({ assert }, { entry, rule }) => {
      const read = () => filesOf(tarArchive([good, entry]))

      assert.throws(read, /entry 2: /)
      assert.throws(read, rule)
    })

  test('test_an_archive_without_its_end_is_refused ({$self})')
    .with(['empty', 'no closing blocks', 'one closing block', 'half a file', 'half a block'])
    .run(({ assert }, kind) => {
      const whole = tarArchive([good])
      const cut = {
        'empty': Buffer.alloc(0),
        'no closing blocks': tarArchive([good], 0),
        'one closing block': tarArchive([good], 1),
        'half a file': whole.subarray(0, 515),
        'half a block': whole.subarray(0, -1),
      }[kind]!

      assert.throws(() => filesOf(cut), /cut short/)
    })

  test('test_nothing_may_follow_the_end_of_an_archive', ({ assert }) => {
    for (const closingBlocks of [1, 2]) {
      const two = Buffer.concat([tarArchive([good], closingBlocks), tarArchive([good])])
      assert.throws(() => filesOf(two), /after the end/)
    }
  })
})
