import { ApplicationInitStatus } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { appSources } from '../../../testing/app-sources'
import { FAKE_SECRET } from '../../../testing/visitor-requests'
import { CLOCK } from '../clock'
import { livingLinkKey, provideLivingLinkSweep } from './living_link_store'

describe('LivingLinkStore', () => {
  const store = (slug: string, expiresAt: string) =>
    localStorage.setItem(
      livingLinkKey(slug),
      JSON.stringify({ id: 4, secret: FAKE_SECRET, expiresAt })
    )
  /** The start of the app, on a page of no tree. */
  async function start() {
    TestBed.configureTestingModule({
      providers: [
        { provide: CLOCK, useValue: () => new Date('2026-12-30T10:00:00.000Z') },
        provideLivingLinkSweep(),
      ],
    })
    await TestBed.inject(ApplicationInitStatus).donePromise
  }

  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('test_a_start_drops_every_link_whose_day_came_also_of_trees_nobody_opens', async () => {
    store('glim', '2026-12-30T09:00:00.000Z')
    store('moor', '2026-11-01T09:00:00.000Z')
    store('braces', '2027-01-05T09:00:00.000Z')
    localStorage.setItem('monkiroots:theme', 'dark')
    await start()

    expect(Object.keys(localStorage).sort()).toEqual([livingLinkKey('braces'), 'monkiroots:theme'])
  })

  it('test_the_app_sweeps_at_its_start', () => {
    const config = appSources().find(({ path }) => path === 'app.config.ts')
    expect(config?.text).toContain('    provideLivingLinkSweep(),\n')
  })

  it('test_a_start_goes_on_where_the_storage_is_refused', async () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })

    await expect(start()).resolves.toBeUndefined()
  })
})
