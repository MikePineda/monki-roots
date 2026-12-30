import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core'
import type { TreeSummary } from '@monkiroots/shared'
import { UnfinishedWork } from '../app_update/unfinished_work'
import { ON_PAGE_RESTORED } from '../navigation/page_restored'
import { OpenedTrees } from '../opened_trees/opened_trees'
import { CameByLink } from '../visitor/came_by_link'
import { KeptLink } from '../visitor/kept_link'
import { LivingLinkStore } from '../visitor/living_link_store'
import { VisitorAnswers } from '../visitor/visitor_answers'
import { TreeAccessClient, type LockResult, type UnlockResult } from './tree_access.client'
import { TREE_LOCK_CHANNEL } from './tree_lock_channel'
import { TreeStore } from './tree.store'

/** What to show at the address of a tree. */
export type TreeScreen =
  | 'loading'
  | 'unlock'
  | 'tree'
  /** Unlocked, but nothing was imported into it yet. */
  | 'empty'
  | 'not_found'
  | 'offline'
  | 'app_too_old'
  | 'failed'

type LookUp = 'pending' | 'found' | 'not_found' | 'offline' | 'failed'

/**
 * Who may see the tree at `/t/:slug`. It joins what the API says about the
 * tree (its name, whether it is unlocked) with what `TreeStore` could load.
 */
@Injectable({ providedIn: 'root' })
export class TreeGate {
  private readonly client = inject(TreeAccessClient)
  private readonly store = inject(TreeStore)
  private readonly openedTrees = inject(OpenedTrees)
  private readonly work = inject(UnfinishedWork)
  private readonly answers = inject(VisitorAnswers)
  private readonly keptLink = inject(KeptLink)
  private readonly cameByLink = inject(CameByLink)
  private readonly livingLink = inject(LivingLinkStore)

  private readonly currentSlug = signal<string | null>(null)
  private readonly tree = signal<TreeSummary | null>(null)
  private readonly lookUpState = signal<LookUp>('pending')
  /** Grows when the tree is asked for, unlocked or closed: an older answer does not count. */
  private asked = 0
  private readonly closedTimes = signal<ReadonlyMap<string, number>>(new Map())

  /** Known before the tree is unlocked, unlike everything else in it. */
  readonly treeName = computed(() => this.tree()?.name ?? '')

  /** Where an assistant connects, when this tree takes them and is unlocked here. */
  readonly connectorUrl = computed(() => {
    const tree = this.tree()
    return tree?.unlocked === true ? (tree.connectorUrl ?? null) : null
  })

  /**
   * The tree this browser keeps, by its slug: it came in with the passphrase, and may
   * read what visitors said and sent. `null` for whoever came in by a link, and while the
   * tree is locked.
   */
  readonly keeperOf = computed(() => {
    const tree = this.tree()
    return tree?.unlocked === true && tree.keeper === true ? tree.slug : null
  })

  /** Whether it is known by now who keeps the tree of the address. */
  readonly knowsKeeper = computed(() => this.tree() !== null || this.lookUpState() !== 'pending')

  readonly isKeeper = computed(() => this.keeperOf() !== null)

  /**
   * Whether this browser is inside by a link: the server says so, or, while it has not
   * answered or cannot be asked, the device remembers it (`CameByLink`).
   */
  readonly isGuest = computed(() => {
    const [tree, slug] = [this.tree(), this.currentSlug()]
    if (tree !== null) return tree.unlocked && !this.isKeeper()
    return slug !== null && this.lookUpState() !== 'not_found' && this.cameByLink.has(slug)
  })

  /** The closed tree whose door somebody asked for on the screen that is for guests. */
  private readonly doorOf = signal<string | null>(null)

  /**
   * Somebody who came in by a link is outside again, since today or since another visit:
   * they closed the tree or their link was withdrawn. Their way back is a link, never the
   * passphrase, unless they say that they keep the tree (`showDoor`).
   */
  readonly wasGuest = computed(() => {
    const slug = this.currentSlug()
    if (slug === null || this.tree()?.unlocked !== false || this.doorOf() === slug) return false
    return this.cameByLink.has(slug)
  })

  readonly screen = computed<TreeScreen>(() => {
    const slug = this.currentSlug()
    const lookUp = this.lookUpState()
    if (slug === null || this.store.slug() !== slug) return 'loading'
    if (lookUp === 'not_found') return 'not_found'
    switch (this.store.state()) {
      case 'ready':
        return 'tree'
      case 'locked': {
        const tree = this.tree()
        if (tree === null) return lookUp === 'found' || lookUp === 'pending' ? 'loading' : lookUp
        return tree.unlocked && tree.snapshotVersion === null ? 'empty' : 'unlock'
      }
      case 'offline_without_cache':
        return 'offline'
      case 'app_too_old':
        return 'app_too_old'
      case 'failed':
        return 'failed'
      case 'idle':
      case 'loading':
        return 'loading'
    }
  })

  constructor() {
    inject(TREE_LOCK_CHANNEL).listen((slug) => {
      const isGone = this.lookUpState() === 'not_found'
      this.closed(slug)
      // Closed, or not there any more: the other tab does not say which. A tab that knows
      // that it is gone does not ask: its answer would make the other one ask, for ever.
      if (slug === this.currentSlug() && !isGone) void this.lookUp(slug)
    })
    inject(DestroyRef).onDestroy(inject(ON_PAGE_RESTORED)(() => void this.recheck()))
  }

  /**
   * Whether this browser keeps a tree, for an address that only its keeper has. The server is
   * asked for the summary, as for any address of the tree, and only while this visit does not
   * know. Not known (no connection, a locked tree) is no.
   */
  async keeps(slug: string): Promise<boolean> {
    if (this.tree()?.slug === slug) return this.keeperOf() === slug
    const result = await this.client.lookUp(slug)
    return result.kind === 'found' && result.tree.unlocked && result.tree.keeper === true
  }

  /**
   * Whoever keeps the tree and once came in by a link on this device asks for its door, for
   * this visit only: the device forgets the link when the passphrase opens the tree.
   */
  showDoor(isAsked: boolean): void {
    this.doorOf.set(isAsked ? this.currentSlug() : null)
  }

  /** Shows the tree of an address, or tries again after a failure. */
  async open(slug: string): Promise<void> {
    if (slug !== this.currentSlug()) {
      this.currentSlug.set(slug)
      this.tree.set(null)
    }
    await Promise.all([this.store.open(slug), this.lookUp(slug)])
  }

  async unlock(passphrase: string): Promise<UnlockResult> {
    const slug = this.currentSlug()
    if (slug === null) return { kind: 'failed' }
    const answered = this.work.begin()
    const result = await this.client.unlock(slug, passphrase).finally(answered)
    if (slug !== this.currentSlug()) return result
    if (result.kind === 'unlocked') {
      this.asked++
      this.found(result.tree)
      void this.store.treeUnlocked(slug)
    }
    if (result.kind === 'not_found') this.notFound(slug)
    return result
  }

  /**
   * The server opened the tree for this browser in another way than its passphrase: a
   * personal link. The tree loads as after an unlock.
   */
  async entered(tree: TreeSummary): Promise<void> {
    if (tree.slug !== this.currentSlug()) this.currentSlug.set(tree.slug)
    this.asked++
    // The link this device gave was of whoever was inside before.
    this.livingLink.forget(tree.slug)
    this.found(tree)
    await this.store.treeUnlocked(tree.slug)
  }

  /**
   * Locks the tree on the server, then wipes it from this device. When the
   * server cannot be asked the tree stays open: its cookie is out of reach,
   * so saying "closed" would be a lie.
   */
  close(): Promise<LockResult> {
    const done = this.work.begin()
    return this.lockAndWipe().finally(done)
  }

  private async lockAndWipe(): Promise<LockResult> {
    const slug = this.currentSlug()
    if (slug === null) return { kind: 'failed' }
    const result = await this.client.lock(slug)
    if (result.kind !== 'locked') return result
    this.closed(slug)
    await this.store.treeLocked(slug)
    if (slug === this.currentSlug() && this.tree() === null) await this.lookUp(slug)
    return result
  }

  /**
   * Grows each time this tree is found closed in this browser: locked here, in another tab
   * or by the server. What somebody kept of an open tree, such as a count read as its
   * keeper, is of the time it was read at and of no later one. Another tree that is closed
   * says nothing of this one. Read in a `computed` or an effect, it is followed.
   */
  timesClosed(slug: string): number {
    return this.closedTimes().get(slug) ?? 0
  }

  /** It may have been closed while the browser kept this page aside. */
  private async recheck(): Promise<void> {
    const slug = this.currentSlug()
    if (slug !== null) await Promise.all([this.store.recheck(), this.lookUp(slug)])
  }

  private closed(slug: string): void {
    this.openedTrees.forget(slug)
    // Locked here or in another tab: a link that the page kept does not outlive it.
    this.keptLink.forget(slug)
    this.over(slug)
    if (slug !== this.currentSlug()) return
    this.asked++
    this.tree.update((tree) => tree && { ...tree, unlocked: false, snapshotVersion: null })
  }

  private async lookUp(slug: string): Promise<void> {
    const asked = ++this.asked
    this.lookUpState.set('pending')
    const result = await this.client.lookUp(slug)
    if (asked !== this.asked) return
    if (result.kind === 'found') this.found(result.tree)
    else if (result.kind === 'not_found') this.notFound(slug)
    else this.lookUpState.set(result.kind)
  }

  private found(tree: TreeSummary): void {
    this.tree.set(tree)
    this.lookUpState.set('found')
    if (!tree.unlocked) {
      // The server says it is locked: nothing is sent for it, and the visit that was is over.
      this.over(tree.slug)
      return
    }
    if (tree.keeper === true) {
      this.cameByLink.forget(tree.slug)
      this.store.forgetBeside(tree.slug)
    } else this.cameByLink.remember(tree.slug)
    this.openedTrees.remember(tree)
    // Reading it drops one whose day came, also when nobody invites in this visit.
    this.livingLink.read(tree.slug)
    // What a visitor said while there was no connection goes now, without asking again.
    void this.answers.sendWaiting(tree.slug)
    if (tree.legendCutoffYear !== null) {
      this.store.useLegendCutoff(tree.slug, tree.legendCutoffYear)
    }
  }

  private notFound(slug: string): void {
    this.tree.set(null)
    this.lookUpState.set('not_found')
    this.openedTrees.forget(slug)
    this.keptLink.forget(slug)
    this.cameByLink.forget(slug)
    this.over(slug)
    void this.store.treeLocked(slug)
  }

  /**
   * The visit to a tree ended: what the services of a visit remember of it ends too, and so
   * does the link that this device gave, whose secret is stored.
   */
  private over(slug: string): void {
    this.closedTimes.update((times) => new Map(times).set(slug, (times.get(slug) ?? 0) + 1))
    this.answers.forget(slug)
    this.livingLink.forget(slug)
  }
}
