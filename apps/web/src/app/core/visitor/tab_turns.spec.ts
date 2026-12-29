import { TestBed } from '@angular/core/testing'
import { TAB_TURNS } from './tab_turns'

describe('one tab at a time', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('test_the_work_waits_for_its_turn_among_the_tabs_under_its_name', async () => {
    const asked: string[] = []
    const locks = {
      request: async (name: string, work: () => Promise<unknown>) => {
        asked.push(name)
        return work()
      },
    }
    vi.stubGlobal('navigator', { ...navigator, locks })
    TestBed.resetTestingModule()
    const turns = TestBed.inject(TAB_TURNS)

    expect(await turns('answer:glim', async () => 'done')).toBe('done')
    expect(asked).toEqual(['answer:glim'])
  })

  it('test_a_browser_that_cannot_wait_for_another_tab_runs_the_work_at_once', async () => {
    vi.stubGlobal('navigator', { ...navigator, locks: undefined })
    TestBed.resetTestingModule()
    const turns = TestBed.inject(TAB_TURNS)

    expect(await turns('answer:glim', async () => 'done')).toBe('done')
  })
})
