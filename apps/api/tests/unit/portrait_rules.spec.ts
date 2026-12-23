import { test } from '@japa/runner'
import { isPortraitAddress } from '#domain/portrait_address'
import { portraitChanges } from '#domain/portrait_changes'
import {
  abandonedBefore,
  isPortraitFileName,
  partialPortraitName,
  portraitFileName,
  uselessPortraitFiles,
} from '#domain/portrait_file_name'
import { mayShowPortrait } from '#domain/portrait_visibility'
import { LIVING_POLICIES } from '#domain/living_policies'

const IN_SNAPSHOT = { dead: false, living: true, absent: undefined }
const everyPolicy = LIVING_POLICIES.flatMap((tree) =>
  LIVING_POLICIES.flatMap((snapshot) =>
    (['on', 'off'] as const).map((setting) => ({ tree, snapshot, setting }))
  )
)

/** A living person who is in the snapshot: the only one the policies and the setting decide on. */
const LIVING_IN_THE_SNAPSHOT = [
  { tree: 'full', snapshot: 'full', off: 'shown', on: 'shown' },
  { tree: 'full', snapshot: 'name_only', off: 'not_shown', on: 'shown' },
  { tree: 'name_only', snapshot: 'full', off: 'not_shown', on: 'shown' },
  { tree: 'name_only', snapshot: 'name_only', off: 'not_shown', on: 'shown' },
  // Nobody living is told about under `hidden`, whatever the setting says.
  { tree: 'full', snapshot: 'hidden', off: 'not_shown', on: 'not_shown' },
  { tree: 'name_only', snapshot: 'hidden', off: 'not_shown', on: 'not_shown' },
  { tree: 'hidden', snapshot: 'full', off: 'not_shown', on: 'not_shown' },
  { tree: 'hidden', snapshot: 'name_only', off: 'not_shown', on: 'not_shown' },
  { tree: 'hidden', snapshot: 'hidden', off: 'not_shown', on: 'not_shown' },
] as const

test.group('Who has a portrait that may be shown', () => {
  test(
    'test_{who}_person_is_{answer}_with_policy_{tree}_a_snapshot_made_under_{snapshot}_and_the_setting_{setting}'
  )
    .with([
      ...everyPolicy.map((given) => ({ who: 'dead' as const, ...given, answer: 'shown' })),
      ...everyPolicy.map((given) => ({ who: 'absent' as const, ...given, answer: 'not_shown' })),
      ...LIVING_IN_THE_SNAPSHOT.flatMap(({ tree, snapshot, ...answers }) =>
        (['on', 'off'] as const).map((setting) => ({
          who: 'living' as const,
          tree,
          snapshot,
          setting,
          answer: answers[setting] as string,
        }))
      ),
    ])
    .run(({ assert }, { who, tree, snapshot, setting, answer }) => {
      const conditions = { tree, snapshot, livingPortraitsShown: setting === 'on' }

      assert.equal(mayShowPortrait(IN_SNAPSHOT[who], conditions), answer === 'shown')
    })
})

test.group('Portrait rules', () => {
  test('test_only_two_full_policies_show_somebody_living', ({ assert }) => {
    for (const tree of LIVING_POLICIES) {
      for (const snapshot of LIVING_POLICIES) {
        const policies = { tree, snapshot, livingPortraitsShown: false }
        assert.isTrue(mayShowPortrait(false, policies))
        assert.isFalse(mayShowPortrait(undefined, policies))
        assert.equal(mayShowPortrait(true, policies), tree === 'full' && snapshot === 'full')
      }
    }
  })

  test('test_a_load_tells_what_it_changes', ({ assert }) => {
    const current = new Map([
      ['same', 'a'],
      ['other', 'b'],
      ['absent', 'c'],
      ['skipped', 'd'],
    ])
    const packed = [
      { personId: 'same', sha256: 'a' },
      { personId: 'other', sha256: 'z' },
      { personId: 'new', sha256: 'n' },
    ]
    const named = new Set(['same', 'other', 'new', 'skipped'])
    const merged = {
      stored: [packed[2]],
      replaced: [packed[1]],
      unchanged: [packed[0]],
      removed: [],
    }

    assert.deepEqual(portraitChanges(current, packed, { named, prune: false }), merged)
    assert.deepEqual(portraitChanges(current, packed, { named, prune: true }), {
      ...merged,
      removed: ['absent'],
    })
  })

  test('test_only_files_of_ours_that_nothing_needs_are_useless', ({ assert }) => {
    const now = new Date('2026-12-24T00:00:00Z')
    const [used, unused] = ['a'.repeat(64), 'b'.repeat(64)]
    const abandoned = partialPortraitName(used, new Date('2026-12-22T00:00:00Z'), 'ab12')
    const names = [
      portraitFileName(used),
      portraitFileName(unused),
      abandoned,
      partialPortraitName(used, new Date('2026-12-23T12:00:00Z'), 'ab12'),
      'notes.txt',
      `${unused}.webp.bak`,
    ]
    assert.deepEqual(names.map(isPortraitFileName), [true, true, true, true, false, false])

    assert.deepEqual(uselessPortraitFiles(names, new Set([used]), abandonedBefore(now)), [
      portraitFileName(unused),
      abandoned,
    ])
  })

  test('test_only_the_id_of_a_portrait_makes_a_portrait_address', ({ assert }) => {
    const prefix = '/api/v1/trees/fizz'
    for (const path of [
      '/portraits/%FF',
      '/portraits/a%',
      '/portraits/%FF/',
      '/portraits/%FF?v=1',
    ]) {
      assert.isTrue(isPortraitAddress(prefix + path), path)
    }
    for (const path of [
      '/portraits',
      '/portraits/',
      '/snapshot/%FF',
      '%FF/portraits/a',
      '/portraits/a/%FF',
    ]) {
      assert.isFalse(isPortraitAddress(prefix + path), path)
    }
  })
})
