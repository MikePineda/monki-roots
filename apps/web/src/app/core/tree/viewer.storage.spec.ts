import { TestBed } from '@angular/core/testing'
import { ViewerStorage, viewerStorageKey } from './viewer.storage'

describe('ViewerStorage', () => {
  const visit = () => {
    TestBed.resetTestingModule()
    return TestBed.inject(ViewerStorage)
  }
  const blockStorage = () => {
    const blocked = () => {
      throw new DOMException('The operation is insecure', 'SecurityError')
    }
    for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(blocked)
    }
  }

  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('test_an_answer_is_kept_for_its_tree_until_it_is_deleted', () => {
    const viewers = visit()
    viewers.write('glim', 'dad')
    viewers.write('moor', '')

    expect([viewers.read('glim'), viewers.read('moor'), viewers.read('fen')]).toEqual([
      'dad',
      '',
      null,
    ])
    expect(localStorage.getItem(viewerStorageKey('glim'))).toBe('dad')
    expect(visit().read('glim')).toBe('dad')

    viewers.delete('glim')
    expect([viewers.read('glim'), viewers.read('moor')]).toEqual([null, ''])
    expect(localStorage.getItem(viewerStorageKey('glim'))).toBeNull()
  })

  it('test_with_storage_blocked_an_answer_lasts_for_the_visit', () => {
    blockStorage()
    const viewers = visit()
    expect(viewers.read('glim')).toBeNull()

    viewers.write('glim', '')
    expect(viewers.read('glim')).toBe('')
    viewers.write('glim', 'dad')
    expect([viewers.read('glim'), viewers.read('moor')]).toEqual(['dad', null])

    viewers.delete('glim')
    expect(viewers.read('glim')).toBeNull()
    // Another load of the page is another visit.
    viewers.write('glim', 'dad')
    expect(visit().read('glim')).toBeNull()
  })

  it('test_what_the_storage_takes_is_not_kept_twice', () => {
    const viewers = visit()
    const refused = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })
    viewers.write('glim', 'dad')
    expect(viewers.read('glim')).toBe('dad')
    refused.mockRestore()

    viewers.write('glim', 'mum')
    // As the tab that closes the tree does.
    localStorage.removeItem(viewerStorageKey('glim'))
    expect(viewers.read('glim')).toBeNull()
  })

  it('test_an_answer_given_in_another_tab_is_told_with_its_tree', () => {
    const told: [string, string][] = []
    visit().answeredElsewhere((slug, answer) => told.push([slug, answer]))
    const happens = (event: StorageEventInit) =>
      window.dispatchEvent(new StorageEvent('storage', { storageArea: localStorage, ...event }))

    happens({ key: viewerStorageKey('glim'), newValue: 'dad' })
    happens({ key: viewerStorageKey('the moors'), newValue: '' })
    // Not an answer: it was deleted, it is something else, or it is from the other storage.
    happens({ key: viewerStorageKey('glim'), newValue: null })
    happens({ key: 'monkiroots:theme', newValue: 'dark' })
    happens({ key: null, newValue: null })
    happens({ key: viewerStorageKey('glim'), newValue: 'mum', storageArea: sessionStorage })

    expect(told).toEqual([
      ['glim', 'dad'],
      ['the moors', ''],
    ])
  })

  it('test_a_page_that_is_gone_listens_no_more', () => {
    const told: string[] = []
    visit().answeredElsewhere((slug) => told.push(slug))
    TestBed.resetTestingModule()

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: viewerStorageKey('glim'),
        newValue: 'dad',
        storageArea: localStorage,
      })
    )
    expect(told).toEqual([])
  })
})
