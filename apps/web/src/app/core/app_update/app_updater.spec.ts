import { TestBed } from '@angular/core/testing'
import { SwUpdate } from '@angular/service-worker'
import { AppUpdater } from './app_updater'
import { PAGE_RELOAD } from './page_reload'

describe('AppUpdater', () => {
  const reload = vi.fn()

  /** A page load in the same tab. */
  function visit(worker: Partial<SwUpdate> | null) {
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      providers: [
        { provide: PAGE_RELOAD, useValue: reload },
        { provide: SwUpdate, useValue: worker },
      ],
    })
    return TestBed.inject(AppUpdater)
  }
  const worker = (isNew: boolean, isBehind: boolean) => ({
    isEnabled: true,
    checkForUpdate: vi.fn(async () => isNew),
    activateUpdate: vi.fn(async () => isBehind),
  })

  const control = (controller: object | null) =>
    vi.stubGlobal('navigator', { serviceWorker: { controller } })

  beforeEach(() => {
    control({})
    sessionStorage.clear()
    reload.mockClear()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('test_the_app_reloads_once_and_never_loops', async () => {
    const first = visit(worker(true, true))
    await Promise.all([first.update(), first.update()])
    expect(reload).toHaveBeenCalledTimes(1)

    const second = visit(worker(true, true))
    await second.update()
    expect(reload).toHaveBeenCalledTimes(1)
    expect(second.status()).toBe('unavailable')
  })

  it('test_a_build_that_was_already_downloaded_counts_as_an_update', async () => {
    await visit(worker(false, true)).update()

    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('test_a_tab_that_cannot_remember_does_not_reload', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const updater = visit(worker(true, true))
    await updater.update()

    expect(reload).not.toHaveBeenCalled()
    expect(updater.status()).toBe('unavailable')
  })

  it.each<[string, Partial<SwUpdate> | null]>([
    ['no service worker', null],
    ['a disabled one', { isEnabled: false }],
    ['nothing newer', worker(false, false)],
    [
      'a check that fails',
      { ...worker(true, true), checkForUpdate: () => Promise.reject(Error()) },
    ],
  ])('test_without_an_update_the_app_stays_as_it_is: %s', async (_, sw) => {
    const updater = visit(sw)
    await updater.update()

    expect(updater.status()).toBe('unavailable')
    expect(reload).not.toHaveBeenCalled()
  })

  it('test_without_a_controlling_service_worker_the_page_says_so_at_once', () => {
    control(null)
    const sw = worker(true, true)
    const updater = visit(sw)
    void updater.update()

    expect(updater.status()).toBe('unavailable')
    expect(sw.checkForUpdate).not.toHaveBeenCalled()
  })

  it('test_a_slow_update_check_gives_way_after_five_seconds', async () => {
    vi.useFakeTimers()
    const updater = visit({ ...worker(true, true), checkForUpdate: () => new Promise(vi.fn()) })
    void updater.update()
    await vi.advanceTimersByTimeAsync(4_999)
    expect(updater.status()).toBe('updating')
    await vi.advanceTimersByTimeAsync(1)

    expect(updater.status()).toBe('unavailable')
    expect(reload).not.toHaveBeenCalled()
  })

  it('test_an_update_that_arrives_late_still_reloads_and_only_once', async () => {
    vi.useFakeTimers()
    const checkForUpdate = () => new Promise<boolean>((done) => setTimeout(() => done(true), 8_000))
    const updater = visit({ ...worker(true, true), checkForUpdate })
    void updater.update()
    await vi.advanceTimersByTimeAsync(6_000)
    // Somebody opens another page meanwhile, and the tree is asked for again.
    void updater.update()
    await vi.advanceTimersByTimeAsync(20_000)

    expect(reload).toHaveBeenCalledTimes(1)
  })
})
