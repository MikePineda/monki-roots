import { redactLiving, type LivingPolicy, type TreeData } from '@monkiroots/shared'
import { catalogText } from '../../../testing/catalog-text'
import {
  below,
  descendantOf,
  RECORDED_CHILD,
  withRecordedChild,
  type OutsideCase,
} from '../../../testing/descendants-of'
import { cardsOf } from '../../../testing/every-card'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { leftOfTheDevice } from '../../../testing/of-the-device'
import { firstGenerations, mixedFamily } from '../../../testing/mixed-family'
import type { TreeQuery, TreeQueryKind } from '../../core/tree/tree_queries'
import { TreeQueryEngine } from '../../core/tree/tree_query_engine'
import { descendantInvitationAddress } from '../../../testing/links_people_hold'
import { layoutDrawing } from '../../shared/ui/share-card/share-card-drawing'
import { personPath } from '../address/person_path'
import { familyTreeQuery } from '../family_tree/family_tree_address'
import { readInvitation } from '../invitation/invitation_address'
import { LANGUAGES, type Language } from '../language'
import { DESCENDANT_STEPS } from '../tree/descendant_line'
import type { DescendantViewer } from '../tree/descendant_viewer'
import {
  DEVICE_VIEWER_ID,
  isDeviceOnly,
  relativeBetweenId,
  shareablePersonId,
} from '../tree/device_only_person'
import { rememberedDescendant } from '../tree/remembered_viewer'
import { cardText, sayCard, type ShareCard } from './share_card'
import { coverAddress, shareMessage } from './share_message'

const POLICIES: LivingPolicy[] = ['full', 'name_only', 'hidden']
const DEVICE_ONLY = [DEVICE_VIEWER_ID, relativeBetweenId(1), relativeBetweenId(2)]
/** Whether a text has anything of a reserved id or of what a device remembers, written or encoded. */
const hasSomethingOfTheDevice = leftOfTheDevice
/** The words for each side of a family, in both languages. */
const THE_FATHERS_SIDE = /\b(patern\w*|father['’]s side)\b/i
const THE_MOTHERS_SIDE = /\b(matern\w*|mother['’]s side)\b/i
/**
 * What the pages call whoever the tree does not have, as the catalogs say it today: a card
 * is not a page, and names neither "you" nor a relative in between.
 */
const pageWords = (language: Language) =>
  (['viewer.you', 'viewer.between'] as const).map((key) =>
    catalogText({ key, params: {} }, language)
  )
/** Whether a text has those words as words: "Tú" is not in "Túnez". */
const names = (text: string, word: string) =>
  new RegExp(`(?<!\\p{L})${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\p{L})`, 'u').test(text)

/** The engine as the worker hears a viewer the tree does not have. */
function askedBy(engine: TreeQueryEngine, viewerDescends: DescendantViewer) {
  return {
    answer: <K extends TreeQueryKind>(query: TreeQuery<K>) =>
      engine.answer<K>({ ...query, viewerId: DEVICE_VIEWER_ID, viewerDescends }),
  } as Pick<TreeQueryEngine, 'answer'>
}

/** Everything that arrives with a card: its words, every mark of its drawing, and what goes beside the image. */
function sent(card: ShareCard, language: Language): string {
  const said = sayCard(card, (text) => catalogText(text, language))
  const room = { width: 824, height: 700 }
  const marks =
    said.drawing && layoutDrawing(said.drawing, room, (text, { size }) => text.length * size * 0.5)
  const beside = shareMessage(cardText(said), coverAddress('https://trees.example.com', 'glim'))
  return JSON.stringify([said, marks?.at(0, 0), beside])
}

function everyCard(tree: TreeData, viewer: DescendantViewer, language: Language) {
  const engine = askedBy(new TreeQueryEngine(fictionalSnapshot(tree)), viewer)
  const personIds = tree.persons.map(({ id }) => id)
  return cardsOf(engine, DEVICE_VIEWER_ID, language, personIds)
}

/** The cards that tell of all the ancestors together: the same however far below them the viewer is. */
const OF_ALL_TOGETHER = [
  /^(map|surname)\b/,
  /^(oldest_ancestor|longest_lived_ancestor|youngest_parent|oldest_parent|largest_family)$/,
  /^(century_with_most_ancestors|countries_of_origin|most_common_surname)$/,
  /^ancestors_reached_by_several_paths$/,
]

describe('the cards of whoever a tree does not have, against what the tree knows', () => {
  const families: [string, TreeData, OutsideCase[]][] = [
    [
      'the fictional family',
      fictionalFamily(),
      [
        { personId: 'dad', role: 'father', partnerId: null },
        { personId: 'dad', role: 'father', partnerId: 'mum' },
        { personId: 'grandpa', role: 'father', partnerId: null },
        { personId: 'grandpa', role: 'father', partnerId: 'grandma' },
        { personId: 'mum', role: 'mother', partnerId: null },
      ],
    ],
    ...[3, 11].map((seed): [string, TreeData, OutsideCase[]] => {
      const tree = mixedFamily(seed)
      const parents = tree.parentLinks.filter(
        (link) => link.childId === tree.rootPersonId && link.preferred
      )
      const [first, second] = parents
      return [
        `mixed family ${seed}`,
        tree,
        [
          { personId: first.parentId, role: first.role, partnerId: null },
          { personId: first.parentId, role: first.role, partnerId: second.parentId },
        ] as OutsideCase[],
      ]
    }),
  ]
  const cases = families.flatMap(([family, tree, outside]) =>
    outside.flatMap((one) =>
      LANGUAGES.map((language) => ({
        name: `${family}, below ${one.personId}${one.partnerId ? ' and partner' : ''}, ${language}`,
        ...{ tree, outside: one, language },
      }))
    )
  )
  const dump = (cards: Map<string, ShareCard>, language: Language) =>
    new Map([...cards].map(([what, card]) => [what, sent(card, language)]))

  describe.each(cases)('$name', ({ tree, outside, language }) => {
    const child = dump(everyCard(tree, descendantOf(outside, 1), language), language)

    it('test_every_card_of_a_child_outside_the_tree_is_the_card_of_a_recorded_child', () => {
      const recorded = new TreeQueryEngine(fictionalSnapshot(withRecordedChild(tree, outside)))
      const ids = tree.persons.map(({ id }) => id)
      const real = dump(cardsOf(recorded, RECORDED_CHILD, language, ids), language)

      // No card more and no card less, and each one word for word: a card counts the
      // ancestors, and whoever looks is none of them.
      expect([...child.keys()].sort()).toEqual([...real.keys()].sort())
      for (const [what, card] of child) expect(card, what).toBe(real.get(what))
    })

    it.each([2, 3] as const)(
      'test_%i_steps_below_the_cards_about_all_the_ancestors_are_those_of_the_child',
      (steps) => {
        const cards = dump(everyCard(tree, descendantOf(outside, steps), language), language)
        const together = (from: Map<string, string>) =>
          [...from].filter(([what]) => OF_ALL_TOGETHER.some((kind) => kind.test(what))).sort()

        expect(together(child).length).toBeGreaterThan(0)
        // The relatives in between add no ancestor, no surname, no place and no year.
        expect(together(cards)).toEqual(together(child))
      }
    )

    it.each([1, 2, 3] as const)(
      'test_%i_steps_below_no_card_names_you_or_a_relative_in_between',
      (steps) => {
        for (const [what, card] of everyCard(tree, descendantOf(outside, steps), language)) {
          const said = JSON.stringify(sayCard(card, (text) => catalogText(text, language)))
          for (const word of pageWords(language)) {
            expect(names(said, word), `${what}: ${word}`).toBe(false)
          }
          expect(
            hasSomethingOfTheDevice(sent(card, language), descendantOf(outside, steps)),
            what
          ).toEqual([])
        }
      }
    )
  })
})

describe('whoever exists on a device only, outside it', () => {
  const VIEWERS: DescendantViewer[] = [
    below('dad', 1),
    below('dad', 1, 'mum'),
    below('grandpa', 2),
    below('grandpa', 3, 'grandma'),
    { personId: 'grandpa', line: ['father', 'father', 'father'], partnerId: null },
    below('root', 2),
  ]
  const cases = VIEWERS.flatMap((viewer) =>
    POLICIES.flatMap((policy) => LANGUAGES.map((language) => ({ viewer, policy, language })))
  )

  it.each(cases)(
    'test_a_device_only_person_never_reaches_an_address_or_a_share_card: $viewer.line below $viewer.personId, $policy, $language',
    ({ viewer, policy, language }) => {
      const cards = everyCard(redactLiving(fictionalFamily(), policy), viewer, language)

      // There is something to send, and none of it is about them.
      expect(cards.size).toBeGreaterThan(viewer.personId === 'root' ? 0 : 8)
      for (const [what, card] of cards) {
        const everything = sent(card, language)
        expect(hasSomethingOfTheDevice(everything, viewer), what).toEqual([])
        const said = JSON.stringify(sayCard(card, (text) => catalogText(text, language)))
        for (const word of pageWords(language))
          expect(names(said, word), `${what}: ${word}`).toBe(false)
        expect(everything, what).not.toContain(rememberedDescendant(viewer))
      }
    }
  )

  it.each(cases)(
    'test_a_card_names_the_side_the_viewer_said_and_never_the_other: $viewer.line below $viewer.personId, $policy, $language',
    ({ viewer, policy, language }) => {
      const cards = everyCard(redactLiving(fictionalFamily(), policy), viewer, language)
      // Everybody the tree has for them is on the side of their first step up.
      const other = viewer.line[0] === 'mother' ? THE_FATHERS_SIDE : THE_MOTHERS_SIDE
      const isOnOneSide = viewer.line.length > 1 || viewer.partnerId === null

      for (const [what, card] of cards) {
        if (isOnOneSide) expect(sent(card, language), what).not.toMatch(other)
      }
    }
  )

  it('test_the_cards_of_a_grandchild_name_the_side_that_the_viewer_said', () => {
    const through = (step: 'mother' | 'father') =>
      [...everyCard(fictionalFamily(), { ...below('grandpa', 2), line: [step, 'father'] }, 'es')]
        .map(([, card]) => sent(card, 'es'))
        .join(' ')

    expect(through('mother')).toMatch(THE_MOTHERS_SIDE)
    expect(through('father')).toMatch(THE_FATHERS_SIDE)
  })

  it.each(Array.from({ length: 12 }, (_, at) => at + 1))(
    'test_no_card_of_any_family_carries_a_reserved_id: seed %s',
    (seed) => {
      const tree = mixedFamily(seed)
      for (const personId of firstGenerations(tree).slice(0, 3)) {
        for (const steps of DESCENDANT_STEPS) {
          const viewer = below(personId, steps)
          for (const [what, card] of everyCard(tree, viewer, 'es')) {
            const found = hasSomethingOfTheDevice(sent(card, 'es'), viewer)
            expect(found, `${what} of ${steps} below ${personId}`).toEqual([])
          }
        }
      }
    }
  )

  it.each(DEVICE_ONLY)('test_there_is_no_card_of_a_device_only_person: %j', (personId) => {
    for (const viewer of VIEWERS) {
      const engine = askedBy(new TreeQueryEngine(fictionalSnapshot()), viewer)
      const card = () => engine.answer({ kind: 'cardAncestor', viewerId: '', personId })

      // Like somebody the tree never had: whoever asks learns nothing from the answer.
      expect(card).toThrow('The tree has no person with that id')
    }
  })

  it('test_you_count_as_somebody_living_on_every_card', () => {
    for (const viewer of VIEWERS) {
      const engine = askedBy(new TreeQueryEngine(fictionalSnapshot()), viewer)
      const { cast } = engine.answer({ kind: 'cardFacts', viewerId: DEVICE_VIEWER_ID })

      expect(cast.viewerIsLiving).toBe(true)
      expect([...cast.names.keys()].filter(isDeviceOnly)).toEqual([])
    }
  })

  it.each(DEVICE_ONLY)('test_no_address_is_made_of_a_device_only_person: %j', (id) => {
    expect(shareablePersonId(id)).toBeNull()
    expect(personPath('glim', id)).toBeNull()
    expect(
      descendantInvitationAddress('https://trees.example.com', 'glim', {
        ...{ personId: id, steps: 1, line: null, partnerId: null },
      })
    ).toBeNull()
    // The family tree is drawn around a person of the tree, or around the viewer without saying who.
    expect(familyTreeQuery({ focus: id, gen: 4, look: 'chart', open: [] }).focus).toBeNull()
    // And an address that somebody wrote with one means nothing on any device.
    expect(readInvitation({ you: id })).toBeNull()
    expect(readInvitation({ ancestor: id })).toBeNull()
  })
})
