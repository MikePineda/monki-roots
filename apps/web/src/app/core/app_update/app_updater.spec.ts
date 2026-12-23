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

  beforeEach(() => {
    sessionStorage.clear()
    reload.mockClear()
  })
  afterEach(() => {
    vi.useRealTimers()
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

  it('test_a_service_worker_that_never_answers_is_not_waited_for', async () => {
    vi.useFakeTimers()
    const updater = visit({ ...worker(true, true), checkForUpdate: () => new Promise(vi.fn()) })
    const updated = updater.update()
    expect(updater.status()).toBe('updating')
    await vi.advanceTimersByTimeAsync(30_000)
    await updated

    expect(updater.status()).toBe('unavailable')
  })
})
