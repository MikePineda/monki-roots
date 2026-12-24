import { provideLocationMocks } from '@angular/common/testing'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router } from '@angular/router'
import { FakeTreeServer, PASSPHRASE } from '../../../testing/fake-tree-server'
import { MemorySnapshotCache } from '../../../testing/memory-snapshot-cache'
import { EntryText } from '../navigation/entry_text'
import { DeviceSharing } from '../sharing/device_sharing'
import { SNAPSHOT_CACHE } from '../tree/snapshot_cache'
import { TreeGate } from '../tree/tree_gate'
import { UnfinishedWork } from './unfinished_work'

describe('UnfinishedWork', () => {
  let work: UnfinishedWork

  const show = (markup: string) => (document.body.innerHTML = markup)

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideLocationMocks(),
        { provide: SNAPSHOT_CACHE, useValue: new MemorySnapshotCache() },
      ],
    })
    work = TestBed.inject(UnfinishedWork)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    document.body.replaceChildren()
    localStorage.clear()
  })

  it.each([
    ['an open dialog', '<dialog open></dialog>', true],
    ['a closed dialog', '<dialog></dialog>', false],
    ['a search', '<input type="search" value="zor" />', true],
    ['half a passphrase', '<input type="password" value="zor" />', true],
    ['a passphrase that is shown', '<input type="text" value="zor" />', true],
    ['a longer text', '<textarea>zor</textarea>', true],
    ['an empty field', '<input type="search" /><textarea></textarea>', false],
    ['a slider', '<input type="range" value="7" />', false],
    ['a switch', '<input type="checkbox" checked />', false],
  ])('test_what_is_on_the_page_counts: %s', (_, markup, expected) => {
    expect(work.isAny()).toBe(false)
    show(markup)

    expect(work.isAny()).toBe(expected)
  })

  it('test_a_text_kept_beside_the_address_counts_without_a_field', async () => {
    // The surname that is open, on the first page of the visit too.
    await TestBed.inject(Router).navigateByUrl('/t/glim/apellidos')
    const entry = TestBed.inject(EntryText)
    entry.write('\nvexlantis')
    expect(work.isAny()).toBe(true)
    entry.write('')

    expect(work.isAny()).toBe(false)
  })

  it('test_entering_and_closing_a_tree_count_until_they_are_answered', async () => {
    const server = new FakeTreeServer()
    const seen: boolean[] = []
    vi.spyOn(globalThis, 'fetch').mockImplementation((...asked) => {
      if (String(asked[0]).endsWith('lock')) seen.push(work.isAny())
      return server.fetch(...asked)
    })
    const gate = TestBed.inject(TreeGate)
    await gate.open('glim')
    await gate.unlock('wrong')
    expect([seen, work.isAny()]).toEqual([[true], false])

    await gate.unlock(PASSPHRASE)
    await gate.close()
    expect([seen, work.isAny()]).toEqual([[true, true, true], false])
  })

  it('test_an_image_on_its_way_to_the_device_counts_until_its_address_ends', () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL: () => 'blob:card', revokeObjectURL: vi.fn() })
    )
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    const device = TestBed.inject(DeviceSharing)
    const card = new File(['png'], 'card.png', { type: 'image/png' })
    device.save(card)
    expect(work.isAny()).toBe(true)
    vi.advanceTimersByTime(60_000)
    expect(work.isAny()).toBe(false)

    device.save(card)
    device.forgetSaved()
    expect(work.isAny()).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })
})
