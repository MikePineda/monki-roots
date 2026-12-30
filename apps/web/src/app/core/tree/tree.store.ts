import {
  Injectable,
  computed,
  inject,
  resource,
  signal,
  type Resource,
  type Signal,
} from '@angular/core'
import type {
  FeedFact,
  GrandparentBranch,
  LineRanking,
  TreeFact,
  TreeSnapshot,
  VisitorSide,
} from '@monkiroots/shared'
import { AppUpdater } from '../app_update/app_updater'
import { CLOCK } from '../clock'
import { EntryText } from '../navigation/entry_text'
import { LivingLinkStore } from '../visitor/living_link_store'
import { UnsentNotes } from '../visitor/unsent_notes'
import { WaitingAnswers } from '../visitor/waiting_answers'
import { cardSurnameLevel } from '../../domain/sharing/card_surname_level'
import type { Invitation } from '../../domain/invitation/invitation_address'
import { viewerQuestion, type ViewerQuestion } from '../../domain/invitation/viewer_question'
import { isSameDescendant, type DescendantViewer } from '../../domain/tree/descendant_viewer'
import {
  readRememberedViewer,
  rememberedBeside,
  rememberedDescendant,
  rememberedLook,
  selfOf,
} from '../../domain/tree/remembered_viewer'
import { typedNameRead } from '../../domain/visitor/typed_name'
import {
  descendantFrom,
  lookedAs,
  NOBODY_CHOSEN,
  standingAnswer,
  takesOutsiders,
  viewerFrom,
  speaksOfTheTree,
  whoLooks,
} from '../../domain/tree/viewer_choice'
import { SavedTrees } from './saved_trees'
import type { SavedPortraits } from './snapshot_cache'
import { SnapshotClient } from './snapshot.client'
import type { TreeEngine } from './tree_engine'
import { treeEngineErrorCode } from './tree_engine_error'
import { TreeEngineLoader } from './tree_engine.loader'
import type {
  LongestLinesView,
  TreeAnswer,
  TreeQuery,
  TreeQueryInput,
  TreeQueryKind,
} from './tree_queries'
import type {
  AlivePage,
  AncestorFan,
  BirthsPage,
  CardAncestor,
  CardFacts,
  CardFan,
  CardLine,
  CardNumbers,
  CardOrigins,
  CardSky,
  CardSurname,
  CardSurnames,
  CardTimeline,
  Completeness,
  FamilyTree,
  FamilyTreeBranches,
  GrandparentReach,
  Journey,
  JourneyFilter,
  JourneyPersonsPage,
  JourneyStep,
  KnownGeneration,
  LifeLine,
  LineEndsPage,
  LineEndsSummary,
  OriginsSummary,
  ParentsMayBe,
  PedigreeCollapse,
  PersonSheet,
  RelatedPerson,
  SkyChart,
  SkyPersonsPage,
  StarView,
  SurnameCarriersPage,
  SurnameCount,
  SurnameGeneration,
  SurnameLevel,
  SurnameOrder,
  SurnameRanking,
  SurnameThreadView,
  TimelineSummary,
  TreeSides,
  TreeSummary,
  TreeViewer,
  WhoMayBe,
} from './tree_view_models'
import { TREE_LOCK_CHANNEL } from './tree_lock_channel'
import { TourMemory } from '../tour/tour_memory'
import { ViewerStorage } from './viewer.storage'

/** `ready` also covers a saved tree that could not be checked: see `fromCache`. */
export type TreeState =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'locked'
  | 'offline_without_cache'
  | 'failed'
  /** The server has a tree in a format that is newer than this copy of the app. */
  | 'app_too_old'

/** Why the server could not be asked about a saved tree that is on screen. */
export type StaleReason = 'offline' | 'failed'

/**
 * How many persons a page of the answer to a typed name has: more at once are namesakes
 * nobody tells apart at a glance. There is more to show while a page and those before it
 * are fewer than the `total` of the answer.
 */
export const NAMES_OFFERED = 8

/** A full name as a visitor typed it, and the side of the family they said they are on. */
export interface TypedVisitor {
  /** As the field has it: no more than `typedNameRead` of it is sent. */
  name: string
  side: VisitorSide
  /** Which page of the answer, from 0: the first one when it is left out. */
  page?: number
}

/** The same, of somebody the tree does not have. */
export interface TypedOutsider extends TypedVisitor {
  /**
   * Whoever they have just said they are, or were shown as: never offered as their own
   * parent. Nobody when it is left out.
   */
  except?: string | null
}

/** How many of the persons last looked at are offered again. */
const PERSONS_REMEMBERED = 5

interface ShownTree {
  engine: TreeEngine
  etag: string | null
  generatedAt: string
  rootPersonId: string
  personIds: readonly string[]
  /** Who of them is alive, as the tree says it. */
  livingIds: ReadonlySet<string>
  /** The tree knows a parent of that person. */
  hasParents: (personId: string) => boolean
  /** The tree tells more of them than their names (`tellsOfTheLiving`). */
  livingTold: boolean
  fromCache: boolean
  /** How many times the server had confirmed a tree by then; 0 while it has not this one. */
  check: number
  /** The index that was kept with a saved copy. */
  portraits: SavedPortraits | null
}

/**
 * The tree on screen and who looks at it. It shows the saved copy at once,
 * asks the server for a newer one, and swaps it in without a reload. When the
 * server or the user locks the tree, nothing of it stays on this device nor
 * on the screen of any other tab.
 *
 * Questions (`summary`, `person`…) return a resource. Call them where
 * `inject()` works, such as a component field: the resource lives as long as
 * the component, runs again when the viewer, the tree or its input changes,
 * and drops answers that arrive late.
 */
@Injectable({ providedIn: 'root' })
export class TreeStore {
  private readonly client = inject(SnapshotClient)
  private readonly saved = inject(SavedTrees)
  private readonly loader = inject(TreeEngineLoader)
  private readonly viewers = inject(ViewerStorage)
  private readonly tourMemory = inject(TourMemory)
  private readonly clock = inject(CLOCK)
  private readonly updater = inject(AppUpdater)
  private readonly typed = inject(EntryText)
  private readonly waitingAnswers = inject(WaitingAnswers)
  private readonly unsentNotes = inject(UnsentNotes)
  private readonly livingLink = inject(LivingLinkStore)
  private readonly otherTabs = inject(TREE_LOCK_CHANNEL)

  private readonly currentState = signal<TreeState>('idle')
  private readonly currentSlug = signal<string | null>(null)
  private readonly tree = signal<ShownTree | null>(null)
  private readonly chosenViewer = signal<string | null>(null)
  /** In memory only: a list of who was looked at is nobody else's business. */
  private readonly seen = signal<readonly string[]>([])
  private readonly stale = signal<StaleReason | null>(null)
  private readonly tooOld = signal(false)
  private readonly legendCutoffs = signal<ReadonlyMap<string, number>>(new Map())
  private readonly engine = computed(() => this.tree()?.engine ?? null)

  /** The load in progress. Aborting it makes everything it still does void. */
  private visit: AbortController | null = null
  private checks = 0
  private opening: { slug: string; done: Promise<void> } | null = null

  readonly state = this.currentState.asReadonly()
  readonly slug = this.currentSlug.asReadonly()

  /** Changes when the content of the tree does: the ETag, or the date without one. */
  readonly version = computed(() => {
    const tree = this.tree()
    return tree && (tree.etag ?? tree.generatedAt)
  })

  /** True until the server confirms or replaces the saved copy. */
  readonly fromCache = computed(() => this.tree()?.fromCache ?? false)

  /**
   * Another number each time the server confirms or replaces the tree on screen, so what
   * is read along with it is checked at the same moments. 0 until the first time.
   */
  readonly check = computed(() => this.tree()?.check ?? 0)

  /** Who had a portrait when the copy on screen was saved; `null` when nothing was kept. */
  readonly savedPortraits = computed(() => this.tree()?.portraits ?? null)

  /** Set while a saved copy is on screen and the last try to check it failed. */
  readonly staleReason = computed(() => (this.fromCache() ? this.stale() : null))

  /**
   * This copy of the app cannot read the tree of the server. `AppUpdater` is
   * already looking for a newer one; a saved tree stays on screen meanwhile.
   */
  readonly appIsTooOld = this.tooOld.asReadonly()

  /** Persons from before this year are legendary; `undefined` until the API or the saved copy tells. */
  readonly legendCutoffYear = computed(() => this.legendCutoffs().get(this.slug() ?? ''))

  /** "Who am I?": the chosen person, else the root of the tree. */
  readonly viewer = computed(() => {
    const tree = this.tree()
    return tree && viewerFrom(this.chosenViewer(), tree)
  })

  /**
   * What this device answered and the tree on screen can still take: a person of it, a
   * descendant of one, or "not now".
   */
  private readonly answer = computed(() => {
    const tree = this.tree()
    return tree && standingAnswer(this.chosenViewer(), tree.personIds)
  })

  /**
   * Set while the viewer is somebody the tree does not have: the ancestor in it that they
   * named, and how far below. They exist in this tab and in the worker only, as `viewer()`
   * with an id that no person has; what is kept is this answer, next to the viewer.
   */
  readonly descendantViewer = computed(
    () => {
      const tree = this.tree()
      return tree && descendantFrom(this.chosenViewer(), tree)
    },
    { equal: isSameDescendant }
  )

  /** The tree can be drawn from somebody it does not have: `false` for one that serves a reserved id. */
  readonly takesOutsiders = computed(() => {
    const tree = this.tree()
    return tree !== null && takesOutsiders(tree.personIds)
  })

  /** This device answered who looks at the tree, "not now" included. Until then it is its root, unasked. */
  readonly hasChosenViewer = computed(() => this.answer() !== null)

  /**
   * Who looks, as the top line says it: somebody of the tree who said so, somebody the tree
   * does not have, anybody who sees it as another person for a while, or whoever only looks.
   */
  readonly whoLooks = computed(() => {
    const tree = this.tree()
    return tree && whoLooks(this.chosenViewer(), tree)
  })

  /** Its texts speak of the tree: whoever looks is something else to the family. */
  readonly speaksOfTheTree = computed(() => {
    const tree = this.tree()
    return tree !== null && speaksOfTheTree(this.chosenViewer(), tree)
  })

  /** Whom "you" is in the drawings: the viewer, and nobody for whoever is not that person. */
  readonly you = computed(() => (this.speaksOfTheTree() ? null : this.viewer()))

  /** "Not now", which is also what a guest with another relation left before `chooseBeside`. */
  readonly saidNotNow = computed(
    () => this.tree() !== null && this.chosenViewer() === NOBODY_CHOSEN
  )

  /** Somebody else than the root of the tree looks at it. */
  readonly isSeenAsSomeoneElse = computed(() => {
    const tree = this.tree()
    return tree !== null && this.viewer() !== tree.rootPersonId
  })

  constructor() {
    this.otherTabs.listen((slug) => {
      this.forget(slug)
      void this.saved.lockedElsewhere(slug)
    })
    // A tab that still waits for an answer takes the one given in another. One that has its own keeps it.
    this.viewers.answeredElsewhere((slug, answer) => {
      if (slug === this.slug() && this.tree() !== null && this.answer() === null) {
        this.chosenViewer.set(answer)
      }
    })
  }

  /** Shows a tree. For the one already on screen it only looks for a newer version. */
  open(slug: string): Promise<void> {
    return this.opening?.slug === slug ? this.opening.done : this.start(slug)
  }

  /** Looks for a newer version of the current tree, or tries again after a failure. */
  async refresh(): Promise<void> {
    const slug = this.slug()
    if (slug !== null) await this.open(slug)
  }

  /**
   * The browser brought this page back as it was left, and the tree may have
   * been closed since: nothing of it is shown until the server has answered.
   */
  async recheck(): Promise<void> {
    const slug = this.slug()
    if (slug === null) return
    this.startOver(slug)
    await this.start(slug, (signal) => this.loadUnseen(slug, signal))
  }

  /** Starts the current tree over, worker included, after it could not answer. */
  async restart(): Promise<void> {
    const slug = this.slug()
    if (slug === null) return
    this.clear()
    await this.start(slug)
  }

  /** The API has just unlocked this tree: an answer from before does not count. */
  treeUnlocked(slug: string): Promise<void> {
    return this.start(slug)
  }

  /** The cutoff the API tells with the tree; saved with the copy for when there is no network. */
  async useLegendCutoff(slug: string, year: number): Promise<void> {
    if (this.legendCutoffs().get(slug) === year) return
    this.setLegendCutoff(slug, year)
    await this.saved.saveLegendCutoff(slug, year)
  }

  /** The tree was locked: wipes the saved copy, the loaded tree and the viewer, in every tab. */
  async treeLocked(slug: string): Promise<void> {
    this.otherTabs.announce(slug)
    await this.wipe(slug)
  }

  /** False, and no change, when the tree has nobody with that id. */
  chooseViewer(personId: string): boolean {
    const slug = this.slug()
    if (slug === null || !this.tree()?.personIds.includes(personId)) return false
    this.chosenViewer.set(personId)
    this.viewers.write(slug, personId)
    return true
  }

  /**
   * "I am not in the tree": the viewer is a child, a grandchild or a great-grandchild of
   * one of its persons. False, and no change, when the tree does not have that person.
   */
  chooseDescendantOf(viewer: DescendantViewer): boolean {
    const [slug, tree] = [this.slug(), this.tree()]
    const kept = rememberedDescendant(viewer)
    if (slug === null || tree === null || descendantFrom(kept, tree) === null) return false
    this.chosenViewer.set(kept)
    this.viewers.write(slug, kept)
    return true
  }

  /**
   * "See the tree as this person": for a while, and over what this device answered about
   * itself, which stays kept under the look. False, and no change, when the tree has
   * nobody with that id. Whoever asks to look as themself just stops looking as another.
   */
  lookAs(personId: string): boolean {
    const [slug, tree] = [this.slug(), this.tree()]
    if (slug === null || tree === null) return false
    const self = selfOf(this.chosenViewer())
    if (personId === self) {
      this.lookAsYourself()
      return true
    }
    const kept = rememberedLook(personId, self)
    if (lookedAs(kept, tree) === null) return false
    this.chosenViewer.set(kept)
    this.viewers.write(slug, kept)
    return true
  }

  /** "Volver a ti": the look is over, and the tree is drawn as this device said before it. */
  lookAsYourself(): void {
    const slug = this.slug()
    if (slug === null || this.tree() === null) return
    this.keep(slug, selfOf(this.chosenViewer()))
  }

  /** Back to the person the tree belongs to. */
  chooseRoot(): void {
    const tree = this.tree()
    if (tree !== null) this.chooseViewer(tree.rootPersonId)
  }

  /**
   * "Not now" to the question of a first visit: the tree stays as its root sees it, and
   * this device is not asked again until the tree is closed.
   */
  chooseNobody(): void {
    const slug = this.slug()
    if (slug === null || this.tree() === null) return
    this.chosenViewer.set(NOBODY_CHOSEN)
    this.viewers.write(slug, NOBODY_CHOSEN)
  }

  /**
   * They are something else to the family: the tree is drawn from the place of the person
   * they named, who they are not, or from its root when they named nobody, when the tree
   * knows no parent of that person or when it does not have them any more.
   */
  chooseBeside(personId: string | null): void {
    const slug = this.slug()
    if (slug === null || this.tree() === null) return
    this.keep(slug, rememberedBeside(personId))
  }

  /**
   * Whoever keeps this tree answered here as a guest once, before they opened it with its
   * passphrase. Only guests are something else to the family: that answer goes, with a look
   * over it, and the device is asked like any other. Who they said they are stays.
   */
  forgetBeside(slug: string): void {
    if (readRememberedViewer(selfOf(this.viewers.read(slug))).kind !== 'beside') return
    if (slug === this.slug()) this.keep(slug, null)
    else this.viewers.delete(slug)
  }

  /**
   * What this device is asked before the pages of the tree on screen: who looks at it
   * while it has no answer, or whether what an address says about its reader is right.
   */
  viewerQuestion(invitation: () => Invitation | null): Signal<ViewerQuestion> {
    return computed(() => {
      const tree = this.tree()
      if (tree === null) return { kind: 'none' }
      const { personIds, livingIds } = tree
      const remembered = this.chosenViewer()
      return viewerQuestion({ remembered, invitation: invitation(), personIds, livingIds })
    })
  }

  /** Remembers, until the tree is left, that the page of a person was opened. */
  personSeen(personId: string): void {
    this.seen.update((seen) =>
      [personId, ...seen.filter((id) => id !== personId)].slice(0, PERSONS_REMEMBERED)
    )
  }

  summary(): Resource<TreeSummary | undefined> {
    return this.ask('summary', () => ({}))
  }

  /** What the tree can tell about itself, for "the fact of the day". */
  facts(): Resource<TreeFact[] | undefined> {
    return this.ask('facts', () => ({}))
  }

  /** Everything the tree can tell, for the feed. */
  feedFacts(): Resource<FeedFact[] | undefined> {
    return this.ask('feedFacts', () => ({}))
  }

  grandparentReach(): Resource<GrandparentReach[] | undefined> {
    return this.ask('grandparentReach', () => ({}))
  }

  longestLines(
    options: () => { ranking: LineRanking; limit: number }
  ): Resource<LongestLinesView | undefined> {
    return this.ask('longestLines', options)
  }

  /** Idle while there is no id. */
  person(personId: () => string | undefined): Resource<PersonSheet | undefined> {
    return this.ask('person', () => {
      const id = personId()
      return id === undefined ? undefined : { personId: id }
    })
  }

  /** Idle while there is no text. */
  search(text: () => string, limit = 20): Resource<RelatedPerson[] | undefined> {
    return this.ask('search', () => (text().trim() === '' ? undefined : { text: text(), limit }))
  }

  /** The closest family of the viewer, who comes first. */
  nearest(limit: number): Resource<RelatedPerson[] | undefined> {
    return this.ask('nearest', () => ({ limit }))
  }

  /** The persons whose page was opened, the last one first. */
  recentlySeen(): Resource<RelatedPerson[] | undefined> {
    return this.persons(() => this.seen())
  }

  /** These persons, without the ones the tree does not have. Idle while there are no ids. */
  persons(personIds: () => readonly string[] | undefined): Resource<RelatedPerson[] | undefined> {
    return this.ask('persons', () => {
      const ids = personIds()
      return ids === undefined ? undefined : { personIds: ids }
    })
  }

  commonSurnames(limit: number): Resource<SurnameCount[] | undefined> {
    return this.ask('surnames', () => ({ like: null, limit }))
  }

  /** Surnames spelled almost like a text; idle while there is none. */
  similarSurnames(text: () => string, limit: number): Resource<SurnameCount[] | undefined> {
    return this.ask('surnames', () => (text().trim() === '' ? undefined : { like: text(), limit }))
  }

  /** Who looks at the tree, and the person it belongs to. */
  viewerNames(): Resource<TreeViewer | undefined> {
    return this.ask('viewer', () => ({}))
  }

  /**
   * The tree on screen withholds the data of the living, as far as its snapshot says it
   * (`tellsOfTheLiving`): a page says so of each of them, and never where they are shown.
   */
  readonly withholdsLiving = computed(() => this.tree()?.livingTold === false)

  /** The two sides of the family of the root, whoever looks at the tree. */
  sides(): Resource<TreeSides | undefined> {
    return this.ask('sides', () => ({}))
  }

  /**
   * "Is this you?": the living persons a typed full name may be, `NAMES_OFFERED` of them
   * a page. Idle while there is no name.
   */
  whoMayBe(typed: () => TypedVisitor | undefined): Resource<WhoMayBe | undefined> {
    return this.ask('whoMayBe', () => {
      const asked = typed()
      if (asked === undefined || asked.name.trim() === '') return undefined
      const { name, side, page = 0 } = asked
      return { name: typedNameRead(name), side, limit: NAMES_OFFERED, page }
    })
  }

  /**
   * "Are you a child of these two?": whose child somebody the tree does not have may be,
   * by the surnames of their typed full name, the likeliest first and `NAMES_OFFERED` of
   * them a page. Idle while there is no name.
   */
  parentsMayBe(typed: () => TypedOutsider | undefined): Resource<ParentsMayBe | undefined> {
    return this.ask('parentsMayBe', () => {
      const asked = typed()
      if (asked === undefined || asked.name.trim() === '') return undefined
      const { name, side, page = 0, except = null } = asked
      const thisYear = this.thisYear()
      return { name: typedNameRead(name), side, limit: NAMES_OFFERED, page, thisYear, except }
    })
  }

  completeness(): Resource<Completeness | undefined> {
    return this.ask('completeness', () => ({}))
  }

  pedigreeCollapse(): Resource<PedigreeCollapse | undefined> {
    return this.ask('pedigreeCollapse', () => ({}))
  }

  /** The ancestors around the viewer, or around another person. */
  ancestorFan(
    generations: () => number,
    centreId: () => string | undefined = () => undefined
  ): Resource<AncestorFan | undefined> {
    return this.ask('ancestorFan', () => ({ generations: generations(), centreId: centreId() }))
  }

  /** Where the lines of the viewer stop, in numbers. */
  lineEnds(): Resource<LineEndsSummary | undefined> {
    return this.ask('lineEnds', () => ({}))
  }

  /** The persons themselves, some at a time: a tree can have thousands. */
  lineEndsPage(options: () => TreeQueryInput<'lineEndsPage'>): Resource<LineEndsPage | undefined> {
    return this.ask('lineEndsPage', options)
  }

  /** How far the lives of the ancestors go, and how many there were in each period. */
  timeline(isWanted: () => boolean = () => true): Resource<TimelineSummary | undefined> {
    return this.ask('timeline', () => (isWanted() ? { untilYear: this.thisYear() } : undefined))
  }

  /** Who was alive in a year, some at a time. Idle while there is no year. */
  aliveInYear(
    options: () => { year: number; page: number } | undefined
  ): Resource<AlivePage | undefined> {
    return this.ask('aliveInYear', () => {
      const asked = options()
      return asked && { ...asked, untilYear: this.thisYear() }
    })
  }

  /** The lives of the longest line through a grandparent. Idle while there is none. */
  lifeLine(branch: () => GrandparentBranch | undefined): Resource<LifeLine | null | undefined> {
    return this.ask('lifeLine', () => {
      const chosen = branch()
      return chosen && { branch: chosen, untilYear: this.thisYear() }
    })
  }

  /** Where the ancestors were born, century by century. */
  origins(): Resource<OriginsSummary | undefined> {
    return this.ask('origins', () => ({}))
  }

  /** Who was born in a country, some at a time. Idle while there is none. */
  bornInCountry(
    options: () => TreeQueryInput<'bornInCountry'> | undefined
  ): Resource<BirthsPage | undefined> {
    return this.ask('bornInCountry', options)
  }

  /** The surnames of a generation, as families recite them. */
  surnameOrder(level: () => SurnameLevel): Resource<SurnameOrder | undefined> {
    return this.ask('surnameOrder', () => ({ level: level() }))
  }

  /** How far back the viewer's surname and those of the grandparents go. */
  surnameThreads(): Resource<SurnameThreadView[] | undefined> {
    return this.ask('surnameThreads', () => ({}))
  }

  /** The surnames of the ancestors, or those with a text, some at a time. */
  surnameRanking(
    options: () => TreeQueryInput<'surnameRanking'>
  ): Resource<SurnameRanking | undefined> {
    return this.ask('surnameRanking', options)
  }

  /** Who carries a surname, some at a time. */
  surnameCarriers(
    options: () => TreeQueryInput<'surnameCarriers'>
  ): Resource<SurnameCarriersPage | null | undefined> {
    return this.ask('surnameCarriers', options)
  }

  /** How many surnames there are in each generation. */
  surnameGenerations(): Resource<SurnameGeneration[] | undefined> {
    return this.ask('surnameGenerations', () => ({}))
  }

  /** Every known ancestor on one chart. */
  sky(): Resource<SkyChart | undefined> {
    return this.ask('sky', () => ({}))
  }

  /** Who a star is. Idle while none is chosen. */
  skyStar(star: () => number | null): Resource<StarView | null | undefined> {
    return this.ask('skyStar', () => {
      const asked = star()
      return asked === null ? undefined : { star: asked }
    })
  }

  /** The persons of a constellation, some at a time. */
  skyPersons(options: () => TreeQueryInput<'skyPersons'>): Resource<SkyPersonsPage | undefined> {
    return this.ask('skyPersons', options)
  }

  /** The tree around somebody. Idle while nobody is chosen. */
  familyTree(
    options: () => TreeQueryInput<'familyTree'> | undefined
  ): Resource<FamilyTree | undefined> {
    return this.ask('familyTree', options)
  }

  /** The next generations of some of its branches. Idle while none opens. */
  familyTreeBranches(
    options: () => TreeQueryInput<'familyTreeBranches'> | undefined
  ): Resource<FamilyTreeBranches | undefined> {
    return this.ask('familyTreeBranches', options)
  }

  /** What a card may tell as facts, and what it may call the persons in them. */
  cardFacts(): Resource<CardFacts | undefined> {
    return this.ask('cardFacts', () => ({}))
  }

  /** What a card may tell of a longest line. Idle while none is chosen. */
  cardLine(
    choice: () => TreeQueryInput<'cardLine'> | undefined
  ): Resource<CardLine | null | undefined> {
    return this.ask('cardLine', choice)
  }

  cardNumbers(): Resource<CardNumbers | null | undefined> {
    return this.ask('cardNumbers', () => ({}))
  }

  cardOrigins(): Resource<CardOrigins[] | undefined> {
    return this.ask('cardOrigins', () => ({}))
  }

  cardFan(): Resource<CardFan | null | undefined> {
    return this.ask('cardFan', () => ({}))
  }

  cardSky(): Resource<CardSky | null | undefined> {
    return this.ask('cardSky', () => ({}))
  }

  cardGenerations(): Resource<KnownGeneration[] | undefined> {
    return this.ask('cardGenerations', () => ({}))
  }

  /** Idle while there is no year. */
  cardTimeline(year: () => number | undefined): Resource<CardTimeline | null | undefined> {
    return this.ask('cardTimeline', () => {
      const asked = year()
      return asked === undefined ? undefined : { year: asked, untilYear: this.thisYear() }
    })
  }

  cardSurnames(level: () => SurnameLevel): Resource<CardSurnames | null | undefined> {
    return this.ask('cardSurnames', () => ({ level: cardSurnameLevel(level()) }))
  }

  cardSurname(key: () => string): Resource<CardSurname | null | undefined> {
    return this.ask('cardSurname', () => ({ key: key() }))
  }

  /** Idle while there is no id. */
  cardAncestor(personId: () => string | undefined): Resource<CardAncestor | null | undefined> {
    return this.ask('cardAncestor', () => {
      const id = personId()
      return id === undefined ? undefined : { personId: id }
    })
  }

  /** The whole journey back, or through a filter: every step at once. */
  journey(filter: () => JourneyFilter): Resource<Journey | undefined> {
    return this.ask('journey', filter)
  }

  journeyStep(
    options: () => TreeQueryInput<'journeyStep'> | undefined
  ): Resource<JourneyStep | undefined> {
    return this.ask('journeyStep', options)
  }

  /** The persons of a step born in a country, some at a time. */
  journeyPersons(
    options: () => TreeQueryInput<'journeyPersons'>
  ): Resource<JourneyPersonsPage | undefined> {
    return this.ask('journeyPersons', options)
  }

  private thisYear(): number {
    return this.clock().getFullYear()
  }

  private ask<K extends TreeQueryKind>(
    kind: K,
    input: () => TreeQueryInput<K> | undefined
  ): Resource<TreeAnswer<K> | undefined> {
    return resource({
      params: () => {
        const engine = this.engine()
        const viewerId = this.viewer()
        const asked = input()
        if (engine === null || viewerId === null || asked === undefined) return undefined
        const legendCutoffYear = this.legendCutoffYear()
        // Whoever the tree does not have travels with every question, and with nothing else.
        const viewerDescends = this.descendantViewer() ?? undefined
        const query = {
          ...{ ...asked, kind, viewerId, legendCutoffYear },
          ...(viewerDescends && { viewerDescends }),
        } as unknown as TreeQuery<K>
        return { engine, query }
      },
      loader: ({ params }) => params.engine.ask(params.query),
    }).asReadonly()
  }

  private async wipe(slug: string): Promise<void> {
    this.forget(slug)
    await this.saved.locked(slug)
  }

  /** What this tab has in memory of a tree that was locked, and what still comes. */
  private forget(slug: string): void {
    if (slug === this.slug()) {
      this.visit?.abort()
      this.opening = null
      this.clear()
      this.currentState.set('locked')
    }
    this.setLegendCutoff(slug, undefined)
    this.typed.forget(slug)
    // What a visitor said about themselves and did not reach the server, and a note they did not send.
    this.waitingAnswers.delete(slug)
    this.unsentNotes.forget(slug)
    // `TreeGate` does it too: whichever of the two hears first that the tree is locked.
    this.livingLink.forget(slug)
    // Also what this tab kept for itself while the storage was blocked.
    this.viewers.delete(slug)
    // Asked again who they are, they are offered the tour again too.
    this.tourMemory.forget(slug)
  }

  private start(
    slug: string,
    load = (signal: AbortSignal) => this.load(slug, signal)
  ): Promise<void> {
    this.visit?.abort()
    this.visit = new AbortController()
    this.stale.set(null)
    this.tooOld.set(false)
    const done = load(this.visit.signal).finally(() => {
      if (this.opening?.done === done) this.opening = null
    })
    this.opening = { slug, done }
    return done
  }

  private async load(slug: string, signal: AbortSignal): Promise<void> {
    if (slug !== this.slug() || this.tree() === null) {
      await this.showSaved(slug, signal)
      if (signal.aborted) return
    }

    const result = await this.client.fetch(slug, this.tree()?.etag ?? null, signal)
    if (signal.aborted) return
    switch (result.kind) {
      case 'locked':
        // Without a tree on screen another tab may have unlocked it a moment ago.
        return this.tree() === null ? this.wipe(slug) : this.treeLocked(slug)
      case 'not_modified':
        this.tree.update((tree) => tree && { ...tree, fromCache: false, check: ++this.checks })
        this.forgetGoneViewer(slug)
        return
      case 'fresh':
        return this.showFresh(slug, result.snapshot, result.etag, signal)
      case 'offline':
        return this.giveUp('offline_without_cache')
      case 'failed':
        return this.giveUp('failed')
    }
  }

  /** Like `load`, but the saved copy waits for what the server says. */
  private async loadUnseen(slug: string, signal: AbortSignal): Promise<void> {
    const saved = await this.saved.read(slug)
    if (signal.aborted) return
    const result = await this.client.fetch(slug, saved?.etag ?? null, signal)
    if (signal.aborted) return
    if (result.kind === 'locked') return this.wipe(slug)
    if (result.kind === 'fresh') {
      return this.showFresh(slug, result.snapshot, result.etag, signal)
    }
    if (saved !== null) {
      const isCurrent = result.kind === 'not_modified'
      const shown = await this.show(saved.snapshot, saved.etag, !isCurrent, signal, saved.portraits)
      if (signal.aborted) return
      if (shown !== 'shown') {
        await this.saved.discard(slug)
        if (signal.aborted) return
        // Its ETag brought a 304: ask again without one.
        if (isCurrent) return this.load(slug, signal)
      }
      if (isCurrent) return this.forgetGoneViewer(slug)
    }
    this.giveUp(result.kind === 'offline' ? 'offline_without_cache' : 'failed')
  }

  private startOver(slug: string): void {
    this.clear()
    this.currentSlug.set(slug)
    this.currentState.set('loading')
    this.chosenViewer.set(this.viewers.read(slug))
  }

  private async showSaved(slug: string, signal: AbortSignal): Promise<void> {
    this.startOver(slug)

    const saved = await this.saved.read(slug)
    if (saved === null || signal.aborted) return
    if (saved.legendCutoffYear !== undefined && this.legendCutoffYear() === undefined) {
      this.setLegendCutoff(slug, saved.legendCutoffYear)
    }
    const shown = await this.show(saved.snapshot, saved.etag, true, signal, saved.portraits)
    // Written by another version of the app: of no use, and its ETag would bring a 304.
    if (shown !== 'shown' && !signal.aborted) await this.saved.discard(slug)
  }

  private async showFresh(
    slug: string,
    snapshot: TreeSnapshot,
    etag: string | null,
    signal: AbortSignal
  ): Promise<void> {
    const shown = await this.show(snapshot, etag, false, signal)
    if (signal.aborted) return
    if (shown === 'app_too_old') return this.updateApp()
    if (shown === 'failed') return this.giveUp('failed')
    this.forgetGoneViewer(slug)
    const savedAt = new Date().toISOString()
    const legendCutoffYear = this.legendCutoffYear()
    await this.saved.save({
      ...{ slug, etag, version: snapshot.v, savedAt, snapshot },
      ...(legendCutoffYear !== undefined && { legendCutoffYear }),
    })
  }

  /** The old tree stays on screen until the new one is ready to answer. */
  private async show(
    snapshot: TreeSnapshot,
    etag: string | null,
    fromCache: boolean,
    signal: AbortSignal,
    portraits: SavedPortraits | null = null
  ): Promise<'shown' | 'failed' | 'app_too_old'> {
    let engine: TreeEngine | undefined
    let living: TreeAnswer<'living'>
    try {
      engine = await this.loader.load(snapshot)
      // Who is alive, and who has parents, is what the core read: one rule for a damaged value, in the place that decodes.
      living = await engine.ask({ kind: 'living', viewerId: snapshot.rootPersonId })
    } catch (error) {
      engine?.close()
      return treeEngineErrorCode(error) === 'E_UNSUPPORTED_SNAPSHOT_VERSION'
        ? 'app_too_old'
        : 'failed'
    }
    if (signal.aborted) {
      engine.close()
      return 'failed'
    }
    const previous = this.engine()
    const { generatedAt, rootPersonId, persons } = snapshot
    const check = fromCache ? 0 : ++this.checks
    const livingIds = new Set(living.ids)
    const withParents = new Set(living.withParents)
    this.tree.set({
      ...{ engine, etag, generatedAt, rootPersonId, personIds: persons.id, livingIds },
      hasParents: (personId) => withParents.has(personId),
      livingTold: living.told,
      ...{ fromCache, check, portraits },
    })
    this.currentState.set('ready')
    previous?.close()
    return 'shown'
  }

  /**
   * The server confirmed a tree without whom this device chose: that answer is of no use
   * any more, so it is not kept, and the device is asked again.
   */
  private forgetGoneViewer(slug: string): void {
    const tree = this.tree()
    if (slug !== this.slug() || tree === null || tree.fromCache) return
    // A look as somebody who left is over, and what the device said about itself stays.
    if (this.chosenViewer() !== null && this.answer() !== this.chosenViewer()) {
      this.keep(slug, this.answer())
    }
  }

  private keep(slug: string, answer: string | null): void {
    this.chosenViewer.set(answer)
    if (answer === null) this.viewers.delete(slug)
    else this.viewers.write(slug, answer)
  }

  /** A tree on screen stays there: only a lock takes it away. */
  private giveUp(state: 'offline_without_cache' | 'failed'): void {
    if (this.tree() === null) this.currentState.set(state)
    else this.stale.set(state === 'failed' ? 'failed' : 'offline')
  }

  /** Asking the server again would only download the same tree. */
  private updateApp(): void {
    this.tooOld.set(true)
    if (this.tree() === null) this.currentState.set('app_too_old')
    void this.updater.update()
  }

  private setLegendCutoff(slug: string, year: number | undefined): void {
    this.legendCutoffs.update((known) => {
      const cutoffs = new Map(known)
      if (year === undefined) cutoffs.delete(slug)
      else cutoffs.set(slug, year)
      return cutoffs
    })
  }

  private clear(): void {
    this.engine()?.close()
    this.tree.set(null)
    this.chosenViewer.set(null)
    this.seen.set([])
  }
}
