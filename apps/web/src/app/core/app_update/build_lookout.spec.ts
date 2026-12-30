import { TestBed } from '@angular/core/testing'
import { SwUpdate } from '@angular/service-worker'
import { FakeSwUpdate } from '../../../testing/fake-sw-update'
import { setVisibility } from '../../../testing/page-visibility'
import { BuildLookout, LOOK_EVERY_MS, SHORTEST_PAUSE_MS } from './build_lookout'

describe('BuildLookout', () => {
  let worker: FakeSwUpdate

  const browser = (controller: object | null, onLine = true) =>
    vi.stubGlobal('navigator', { onLine, serviceWorker: { controller } })
  const start = (provided: Partial<SwUpdate> | FakeSwUpdate | null = worker) => {
    TestBed.configureTestingModule({ providers: [{ provide: SwUpdate, useValue: provided }] })
    TestBed.inject(BuildLookout).start()
  }
  const looks = () => worker.checkForUpdate.mock.calls.length
  const comeBack = () => {
    setVisibility('hidden')
    setVisibility('visible')
  }

  beforeEach(() => {
    vi.useFakeTimers()
    worker = new FakeSwUpdate()
    browser({})
  })
  afterEach(() => {
    TestBed.resetTestingModule()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('test_the_app_looks_for_a_newer_build_when_it_starts', () => {
    start()

    expect(looks()).toBe(1)
  })

  it('test_coming_back_looks_again_but_not_more_than_once_a_minute', () => {
    start()
    vi.advanceTimersByTime(SHORTEST_PAUSE_MS - 1)
    comeBack()
    expect(looks()).toBe(1)

    vi.advanceTimersByTime(1)
    setVisibility('hidden')
    expect(looks()).toBe(1)
    setVisibility('visible')
    comeBack()
    expect(looks()).toBe(2)
  })

  it('test_it_looks_after_a_minute_away_and_every_five_minutes_in_sight', () => {
    expect([SHORTEST_PAUSE_MS, LOOK_EVERY_MS]).toEqual([60_000, 300_000])
  })

  it('test_a_hidden_tab_asks_nobody_until_somebody_comes_back', () => {
    start()
    setVisibility('hidden')
    vi.advanceTimersByTime(10 * LOOK_EVERY_MS)
    expect(looks()).toBe(1)

    setVisibility('visible')
    expect(looks()).toBe(2)
    vi.advanceTimersByTime(LOOK_EVERY_MS)
    expect(looks()).toBe(3)
  })

  it('test_the_five_minutes_count_from_the_last_look', () => {
    start()
    vi.advanceTimersByTime(LOOK_EVERY_MS - 1_000)
    comeBack()
    expect(looks()).toBe(2)

    vi.advanceTimersByTime(LOOK_EVERY_MS - 1)
    expect(looks()).toBe(2)
    vi.advanceTimersByTime(1)
    expect(looks()).toBe(3)
  })

  it('test_an_app_that_stays_open_looks_now_and_then', () => {
    start()
    vi.advanceTimersByTime(LOOK_EVERY_MS - 1)
    expect(looks()).toBe(1)
    vi.advanceTimersByTime(1)
    expect(looks()).toBe(2)
    vi.advanceTimersByTime(LOOK_EVERY_MS)
    expect(looks()).toBe(3)
  })

  it.each<[string, () => void]>([
    ['offline', () => browser({}, false)],
    ['without a worker in control', () => browser(null)],
  ])('test_nobody_is_asked_%s_and_the_next_chance_is_taken', (_, arrange) => {
    arrange()
    start()
    vi.advanceTimersByTime(LOOK_EVERY_MS)
    comeBack()
    expect(looks()).toBe(0)

    browser({})
    comeBack()
    expect(looks()).toBe(1)
  })

  it('test_without_a_service_worker_no_timer_runs', () => {
    start(null)
    expect(vi.getTimerCount()).toBe(0)
    TestBed.resetTestingModule()
    start({ isEnabled: false })

    expect(vi.getTimerCount()).toBe(0)
  })

  it('test_a_check_that_fails_is_no_news', async () => {
    let failed = 0
    // Not a mock: Vitest looks after what a mock rejects, and nobody would notice it here.
    const checkForUpdate = () => {
      failed++
      return Promise.reject(new Error('no network'))
    }
    start({ isEnabled: true, checkForUpdate })
    await vi.advanceTimersByTimeAsync(LOOK_EVERY_MS)

    expect(failed).toBe(2)
  })

  it('test_an_app_that_ends_stops_looking', () => {
    start()
    TestBed.resetTestingModule()
    vi.advanceTimersByTime(LOOK_EVERY_MS)
    comeBack()

    expect(looks()).toBe(1)
  })
})
