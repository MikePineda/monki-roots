import { signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { setVisibility } from '../../../testing/page-visibility'
import { CLOCK } from '../clock'
import { TreeGate } from '../tree/tree_gate'
import { KeeperInbox } from './keeper_inbox'
import { NewNotes, SHORTEST_COUNT_MS } from './new_notes'

describe('NewNotes', () => {
  const keeperOf = signal<string | null>(null)
  const timesClosed = signal(0)
  const known = signal<number | null>(null)
  const countNew = vi.fn<(slug: string) => Promise<unknown>>()
  let now: number

  function visit() {
    TestBed.configureTestingModule({
      providers: [
        { provide: TreeGate, useValue: { keeperOf, timesClosed } },
        { provide: KeeperInbox, useValue: { countNew, newNotes: () => known() } },
        { provide: CLOCK, useValue: () => new Date(now) },
      ],
    })
    const news = TestBed.inject(NewNotes)
    TestBed.tick()
    return news
  }

  beforeEach(() => {
    keeperOf.set(null)
    known.set(null)
    now = Date.UTC(2026, 11, 28)
    countNew.mockReset().mockResolvedValue({ kind: 'counted', count: 2, isWhole: true })
  })

  afterEach(() => vi.restoreAllMocks())

  it('test_nothing_is_counted_for_a_guest_whatever_they_do', () => {
    known.set(3)
    const news = visit()
    now += SHORTEST_COUNT_MS
    setVisibility('visible')

    expect(countNew).not.toHaveBeenCalled()
    expect(news.count()).toBeNull()
  })

  it('test_the_keeper_has_them_counted_as_soon_as_the_tree_is_theirs', () => {
    const news = visit()
    keeperOf.set('glim')
    TestBed.tick()

    expect(countNew.mock.calls).toEqual([['glim']])
    known.set(2)
    expect(news.count()).toBe(2)
  })

  it('test_coming_back_to_the_app_counts_again_but_not_each_time', () => {
    keeperOf.set('glim')
    visit()
    setVisibility('visible')
    expect(countNew).toHaveBeenCalledTimes(1)

    now += SHORTEST_COUNT_MS
    setVisibility('hidden')
    expect(countNew).toHaveBeenCalledTimes(1)
    setVisibility('visible')
    expect(countNew).toHaveBeenCalledTimes(2)
  })
})
