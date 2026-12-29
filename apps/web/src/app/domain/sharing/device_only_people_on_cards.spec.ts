import { redactLiving, type LivingPolicy, type TreeData } from '@monkiroots/shared'
import { catalogText } from '../../../testing/catalog-text'
import { cardsOf } from '../../../testing/every-card'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import { firstGenerations, mixedFamily } from '../../../testing/mixed-family'
import type { TreeQuery, TreeQueryKind } from '../../core/tree/tree_queries'
import { TreeQueryEngine } from '../../core/tree/tree_query_engine'
import { layoutDrawing } from '../../shared/ui/share-card/share-card-drawing'
import { personPath } from '../address/person_path'
import { familyTreeQuery } from '../family_tree/family_tree_address'
import { descendantInvitationAddress, readInvitation } from '../invitation/invitation_address'
import { LANGUAGES, type Language } from '../language'
import { viewerSides } from '../tree/branch_words'
import { DESCENDANT_STEPS, type DescendantViewer } from '../tree/descendant_viewer'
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
/** Whatever is left of a reserved id or of what a device remembers, written or encoded. */
const RESERVED = /device\S{0,9}(you|between)|descendant\S{0,9}[123]\b/i
/** A side of the family that nobody named. */
const A_SIDE =
  /\b(patern\w*|matern\w*|father['’]s|mother['’]s|de (mi|tu) (papá|mamá|padre|madre))\b/i
/** What the pages call whoever the tree does not have: a card is not a page. */
const PAGE_WORDS = /que no está en el árbol|who is not in the tree/i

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
  return cardsOf(engine, DEVICE_VIEWER_ID, language, personIds, viewerSides(viewer))
}

describe('whoever exists on a device only, outside it', () => {
  const VIEWERS: DescendantViewer[] = [
    { personId: 'dad', steps: 1 },
    { personId: 'grandpa', steps: 2 },
    { personId: 'grandpa', steps: 3 },
    { personId: 'root', steps: 2 },
  ]
  const cases = VIEWERS.flatMap((viewer) =>
    POLICIES.flatMap((policy) => LANGUAGES.map((language) => ({ viewer, policy, language })))
  )

  it.each(cases)(
    'test_a_device_only_person_never_reaches_an_address_or_a_share_card: $viewer.steps below $viewer.personId, $policy, $language',
    ({ viewer, policy, language }) => {
      const cards = everyCard(redactLiving(fictionalFamily(), policy), viewer, language)

      // There is something to send, and none of it is about them.
      expect(cards.size).toBeGreaterThan(viewer.personId === 'root' ? 0 : 8)
      for (const [what, card] of cards) {
        const everything = sent(card, language)
        expect(everything, what).not.toMatch(RESERVED)
        expect(everything, what).not.toMatch(PAGE_WORDS)
        expect(everything, what).not.toContain(rememberedDescendant(viewer))
      }
    }
  )

  it.each(cases.filter(({ viewer }) => viewer.steps > 1))(
    'test_a_card_names_no_side_of_a_family_that_nobody_placed: $viewer.steps below $viewer.personId, $policy, $language',
    ({ viewer, policy, language }) => {
      const cards = everyCard(redactLiving(fictionalFamily(), policy), viewer, language)

      for (const [what, card] of cards) expect(sent(card, language), what).not.toMatch(A_SIDE)
    }
  )

  it('test_the_cards_of_a_child_of_somebody_still_name_the_side_that_is_known', () => {
    const cards = everyCard(fictionalFamily(), { personId: 'dad', steps: 1 }, 'es')

    expect([...cards.values()].some((card) => A_SIDE.test(sent(card, 'es')))).toBe(true)
  })

  it.each(Array.from({ length: 12 }, (_, at) => at + 1))(
    'test_no_card_of_any_family_carries_a_reserved_id: seed %s',
    (seed) => {
      const tree = mixedFamily(seed)
      for (const personId of firstGenerations(tree).slice(0, 3)) {
        for (const steps of DESCENDANT_STEPS) {
          for (const [what, card] of everyCard(tree, { personId, steps }, 'es')) {
            expect(sent(card, 'es'), `${what} of ${steps} below ${personId}`).not.toMatch(RESERVED)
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
      descendantInvitationAddress('https://trees.example.com', 'glim', { personId: id, steps: 1 })
    ).toBeNull()
    // The family tree is drawn around a person of the tree, or around the viewer without saying who.
    expect(familyTreeQuery({ focus: id, gen: 4, look: 'chart', open: [] }).focus).toBeNull()
    // And an address that somebody wrote with one means nothing on any device.
    expect(readInvitation({ you: id })).toBeNull()
    expect(readInvitation({ ancestor: id })).toBeNull()
  })
})
