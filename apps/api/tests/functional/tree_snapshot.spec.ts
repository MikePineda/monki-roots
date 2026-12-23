import { test } from '@japa/runner'
import { brotliDecompressSync } from 'node:zlib'
import app from '@adonisjs/core/services/app'
import { decodeSnapshot, encodeSnapshot, redactLiving } from '@monkiroots/shared'
import type { TreeData } from '@monkiroots/shared'
import {
  placesByPosition,
  smallTree,
  syntheticImportDocument,
  syntheticTree,
} from '@monkiroots/shared/testing'
import { TreeFactory } from '#database/factories/tree_factory'
import Snapshot from '#models/snapshot'
import type Tree from '#models/tree'
import { compressJson } from '#services/payload_compression'
import { TreeImporter } from '#services/tree_importer'
import { rawGet, unlockCookieFor } from '#tests/support/raw_http'
import { importedLinks } from '#tests/support/imported_links'
import { TreeFiles } from '#tests/support/tree_files'

const url = (slug: string) => `/api/v1/trees/${slug}/snapshot`
const NO_INDEX = 'noindex, nofollow'

test.group('Tree snapshot', (group) => {
  let files: TreeFiles

  group.each.setup(async () => {
    files = await TreeFiles.create()
    return () => files.remove()
  })

  async function importedTree(data: TreeData, state?: 'hidden' | 'full'): Promise<Tree> {
    const tree = await (state ? TreeFactory.apply(state) : TreeFactory).create()
    await files.import(tree, data)
    return tree
  }

  const served = async (tree: Tree) => {
    const { body } = await rawGet(url(tree.slug), {
      'cookie': unlockCookieFor(tree),
      'accept-encoding': 'br',
    })
    return JSON.parse(brotliDecompressSync(body).toString())
  }

  test('test_snapshot_of_a_locked_tree_is_404', async ({ assert }) => {
    const tree = await importedTree(syntheticTree())

    const response = await rawGet(url(tree.slug), { 'if-none-match': '*' })

    assert.equal(response.status, 404)
    assert.equal(JSON.parse(response.body.toString()).code, 'E_TREE_NOT_FOUND')
    assert.equal(response.headers['x-robots-tag'], NO_INDEX)
    assert.equal(response.headers['cache-control'], 'no-store')
  })

  test('test_snapshot_of_an_unknown_tree_has_the_same_404_body', async ({ assert }) => {
    const locked = await importedTree(syntheticTree())
    const empty = await TreeFactory.create()
    const answers = [
      await rawGet(url(locked.slug)),
      await rawGet(url('nobody')),
      await rawGet(url(empty.slug), { cookie: unlockCookieFor(empty) }),
    ].map(({ status, headers: { date, 'x-request-id': id, ...headers }, body }) => ({
      status,
      headers,
      body: body.toString(),
    }))

    assert.equal(answers[0].status, 404)
    assert.deepEqual(answers[1], answers[0])
    assert.deepEqual(answers[2], answers[0])
  })

  test('test_snapshot_is_served_as_brotli_and_decodes_to_the_imported_tree', async ({ assert }) => {
    const data = syntheticTree({ personCount: 400, spineLength: 100 })
    const tree = await importedTree(data)

    const response = await rawGet(url(tree.slug), {
      'cookie': unlockCookieFor(tree),
      'accept-encoding': 'gzip, br',
    })

    assert.equal(response.status, 200)
    assert.equal(response.headers['content-encoding'], 'br')
    assert.match(response.headers['content-type']!, /^application\/json/)
    assert.equal(response.headers['cache-control'], 'private, no-cache')
    assert.equal(response.headers['vary'], 'Cookie, Accept-Encoding')
    assert.equal(response.headers['x-robots-tag'], NO_INDEX)
    const stored = await Snapshot.findOrFail(tree.currentSnapshotId)
    assert.isTrue(response.body.equals(stored.payloadBr))

    const decoded = decodeSnapshot(JSON.parse(brotliDecompressSync(response.body).toString()))
    const expected = placesByPosition(redactLiving(data, 'name_only'))
    assert.equal(decoded.name, tree.name)
    assert.deepEqual(
      decoded.persons,
      expected.persons.map((person) => ({ ...person, sourceCount: null }))
    )
    assert.sameDeepMembers(
      decoded.parentLinks,
      importedLinks(expected.parentLinks).map((link) => ({ ...link, lineage: 'unknown' }))
    )
    assert.deepEqual(decoded.couples, expected.couples)
    assert.deepEqual(
      decoded.places,
      expected.places.map((place) => ({ ...place, countryCode: null }))
    )
  })

  test('test_a_stored_v1_snapshot_is_still_served', async ({ assert }) => {
    const data = redactLiving(syntheticTree({ personCount: 400 }), 'name_only')
    const tree = await importedTree(data)
    const imported = await served(tree)
    // As an import before version 2 left it.
    const { bytes, sha256, rawBytes } = await compressJson(encodeSnapshot(data, 'then'))
    const stored = await Snapshot.findOrFail(tree.currentSnapshotId)
    await stored.merge({ payloadBr: bytes, payloadSha256: sha256, rawBytes }).save()

    const response = await rawGet(url(tree.slug), {
      'cookie': unlockCookieFor(tree),
      'accept-encoding': 'br',
    })

    assert.equal(imported.v, 2)
    assert.equal(response.status, 200)
    assert.isTrue(response.body.equals(bytes))
    assert.include(response.headers.etag!, sha256)
    const snapshot = await served(tree)
    assert.equal(snapshot.v, 1)
    assert.deepEqual(decodeSnapshot(snapshot), data)
  })

  test('test_a_client_without_brotli_gets_plain_json ({$self})')
    .with(['', 'gzip', 'br;q=0, gzip'])
    .run(async ({ assert }, accepted) => {
      const tree = await importedTree(syntheticTree())

      const plain = await rawGet(url(tree.slug), {
        cookie: unlockCookieFor(tree),
        ...(accepted && { 'accept-encoding': accepted }),
      })

      assert.equal(plain.status, 200)
      assert.isUndefined(plain.headers['content-encoding'])
      assert.deepEqual(JSON.parse(plain.body.toString()), await served(tree))
    })

  test('test_snapshot_etag_revalidates_with_304', async ({ assert }) => {
    const tree = await importedTree(syntheticTree())
    const get = (headers: Record<string, string> = {}) =>
      rawGet(url(tree.slug), {
        'cookie': unlockCookieFor(tree),
        'accept-encoding': 'br',
        ...headers,
      })
    const first = await get()
    const etag = first.headers.etag!
    assert.match(etag, new RegExp(`^"${tree.id}-1-[0-9a-f]{64}-br"$`))

    const again = await get({ 'if-none-match': etag })

    assert.equal(again.status, 304)
    assert.lengthOf(again.body, 0)
    assert.equal(again.headers.etag, etag)
    assert.equal(again.headers['x-robots-tag'], NO_INDEX)
    assert.equal(again.headers['vary'], 'Cookie, Accept-Encoding')
    assert.equal(again.headers['cache-control'], 'private, no-cache')
    assert.isUndefined(again.headers['content-encoding'])

    const plain = await get({ 'accept-encoding': 'identity' })
    assert.notEqual(plain.headers.etag, etag)

    await files.import(tree, syntheticTree({ seed: 2 }))
    const renewed = await get({ 'if-none-match': etag })
    assert.equal(renewed.status, 200)
  })

  test('test_snapshot_never_carries_dates_or_places_of_living_persons ({$self})')
    .with(['name_only', 'hidden'] as const)
    .run(async ({ assert }, policy) => {
      const rates = { titledRate: 1, occupationRate: 1, otherNameRate: 1 }
      const data = syntheticTree({
        ...{ personCount: 500, livingGenerations: 3, placeCount: 5000 },
        ...rates,
      })
      const tree = await importedTree(data, policy === 'hidden' ? 'hidden' : undefined)

      const snapshot = await served(tree)

      const decoded = decodeSnapshot(snapshot)
      // A date may be there as numbers, so what they decode to counts as well.
      const text = JSON.stringify(snapshot) + JSON.stringify(decoded)
      const living = data.persons.filter((person) => person.living)
      const servedById = new Map(decoded.persons.map((person) => [person.id, person]))
      assert.isAbove(living.length, 5)
      for (const person of living) {
        const { displayName, givenName, surname } = person
        assert.deepEqual(servedById.get(person.id), {
          id: person.id,
          living: true,
          gender: person.gender,
          birth: null,
          death: null,
          sourceCount: null,
          titles: [],
          occupations: [],
          otherNames: [],
          ...(policy === 'hidden'
            ? { displayName: '', givenName: '', surname: '' }
            : { displayName, givenName, surname }),
        })
      }
      const livingIds = new Set(living.map(({ id }) => id))
      for (const { person1Id, person2Id, marriage } of decoded.couples) {
        if (livingIds.has(person1Id) || livingIds.has(person2Id)) assert.isNull(marriage)
      }

      // Nothing only they had may be anywhere in the payload, by any path.
      const eventsOf = (persons: TreeData['persons']) =>
        persons.flatMap(({ birth, death }) => [birth, death]).filter((event) => event !== null)
      const dead = data.persons.filter((person) => !person.living)
      const deadPlaces = new Set([
        ...eventsOf(dead).map(({ placeId }) => placeId),
        ...data.couples.map(({ marriage }) => marriage?.placeId ?? null),
      ])
      const deadDates = new Set(eventsOf(dead).map(({ original }) => original))
      let checkedPlaces = 0
      for (const { placeId, original } of eventsOf(living)) {
        if (!deadDates.has(original)) assert.notInclude(text, JSON.stringify(original))
        if (placeId === null || deadPlaces.has(placeId)) continue
        checkedPlaces++
        const place = data.places.find(({ id }) => id === placeId)!
        assert.notInclude(text, JSON.stringify(place.name))
      }
      assert.isAbove(checkedPlaces, 0)
    })

  test('test_a_living_persons_typed_place_never_names_a_shared_place ({$self})')
    .with(['name_only', 'hidden'] as const)
    .run(async ({ assert }, policy) => {
      const birth = (place: Record<string, string>) => [
        { type: 'http://gedcomx.org/Birth', date: { original: '1701' }, place },
      ]
      const factory = policy === 'hidden' ? TreeFactory.apply('hidden') : TreeFactory
      const tree = await factory.merge({ rootPersonId: 'child' }).create()
      const importer = await app.container.make(TreeImporter)
      await importer.import(
        tree.slug,
        await files.write({
          ...syntheticImportDocument(smallTree({ child: {}, elder: {} })),
          persons: [
            {
              id: 'child',
              living: true,
              facts: birth({ original: 'Vexmouth, the blue house', description: '#p1' }),
            },
            { id: 'elder', living: false, facts: birth({ description: '#p1' }) },
          ],
          places: [{ id: 'p1', latitude: 1, longitude: 2 }],
        })
      )
      await tree.refresh()

      const snapshot = await served(tree)

      assert.notInclude(JSON.stringify(snapshot), 'Vexmouth')
      assert.notInclude(JSON.stringify(snapshot), 'blue house')
      const { places, persons } = decodeSnapshot(snapshot)
      assert.deepEqual(
        places.map(({ name }) => name),
        ['']
      )
      assert.equal(persons.find(({ id }) => id === 'elder')?.birth?.placeId, places[0].id)
    })

  test('test_the_unredacted_source_is_served_only_under_the_full_policy', async ({ assert }) => {
    const data = syntheticTree()
    const tree = await importedTree(data, 'full')

    const decoded = decodeSnapshot(await served(tree))

    assert.isNotNull(decoded.persons[0].birth)
    assert.isTrue(decoded.persons[0].living)
  })
})
