import { Location } from '@angular/common'
import { provideLocationMocks } from '@angular/common/testing'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router } from '@angular/router'
import { CLOCK } from '../clock'
import { EntryText, entryTextState } from './entry_text'

describe('EntryText', () => {
  let now: number

  const visit = () => {
    TestBed.resetTestingModule()
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideLocationMocks(),
        { provide: CLOCK, useValue: () => new Date(now++) },
      ],
    })
    TestBed.inject(Router).setUpLocationChangeListener()
    return TestBed.inject(EntryText)
  }
  const go = (url: string, state = {}) => TestBed.inject(Router).navigateByUrl(url, { state })
  const kept = () => JSON.stringify(TestBed.inject(Location).getState())
  const back = async (url: string) => {
    TestBed.inject(Location).back()
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe(url))
    await vi.waitFor(() => expect(TestBed.inject(Router).currentNavigation()).toBeNull())
  }

  beforeEach(() => {
    now = 1_000
    sessionStorage.clear()
  })

  it('test_typed_text_is_forgotten_when_the_tree_is_closed', async () => {
    const entry = visit()
    await go('/t/glim')
    await go('/t/glim/buscar')
    entry.write('zorvan')
    await go('/t/glim/persona/x')
    await go('/t/glim/quien-soy')
    entry.write('quimbo')
    expect([entry.read(), kept()]).toEqual(['quimbo', expect.stringContaining('quimbo')])

    entry.forget('glim')

    // The entry on screen at once, the ones behind as soon as somebody goes there.
    expect([entry.read(), kept()]).toEqual(['', expect.not.stringContaining('quimbo')])
    await back('/t/glim/persona/x')
    await back('/t/glim/buscar')
    expect([entry.read(), kept()]).toEqual(['', expect.not.stringContaining('zorvan')])

    // What is typed after entering again is kept as always.
    entry.write('feldrin')
    await go('/t/glim')
    await back('/t/glim/buscar')
    expect(entry.read()).toBe('feldrin')
  })

  it('test_closing_a_tree_leaves_the_text_of_another_one', async () => {
    const entry = visit()
    await go('/t/glim')
    await go('/t/other/buscar')
    entry.write('zorvan')
    entry.forget('glim')
    expect(entry.read()).toBe('zorvan')

    await go('/t/glim')
    await back('/t/other/buscar')
    expect(entry.read()).toBe('zorvan')
  })

  it('test_a_link_brings_its_text_until_the_tree_is_closed', async () => {
    const entry = visit()
    entry.forget('glim')
    await go('/t/glim')
    await go('/t/glim/buscar', entryTextState('zorvan'))
    expect(entry.read()).toBe('zorvan')

    await go('/t/glim')
    entry.forget('glim')
    await back('/t/glim/buscar')
    expect([entry.read(), kept()]).toEqual(['', expect.not.stringContaining('zorvan')])
  })

  it('test_a_reload_does_not_bring_back_what_was_forgotten', async () => {
    visit().forget('glim')
    const entry = visit()
    await go('/t/glim')
    await go('/t/glim/buscar', { ...entryTextState('zorvan'), searchTextAt: 1 })

    expect([entry.read(), kept()]).toEqual(['', expect.not.stringContaining('zorvan')])
  })

  it('test_blocked_storage_forgets_for_this_visit', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    const entry = visit()
    await go('/t/glim')
    await go('/t/glim/buscar')
    entry.write('zorvan')
    await go('/t/glim')
    entry.forget('glim')
    await back('/t/glim/buscar')
    vi.restoreAllMocks()

    expect(entry.read()).toBe('')
  })
})
