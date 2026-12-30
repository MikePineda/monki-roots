import { TestBed } from '@angular/core/testing'
import { openLink, visitedServer } from '../../../testing/entry-visit'
import { PASSPHRASE } from '../../../testing/fake-tree-server'
import { leaveInside } from '../../../testing/inviting-visit'
import { rememberBeside, rememberViewer } from '../../../testing/who-is-asked'
import { rememberedBeside, rememberedLook } from '../../domain/tree/remembered_viewer'
import { TreeGate } from './tree_gate'
import { TreeStore } from './tree.store'
import { viewerStorageKey } from './viewer.storage'

describe('whoever keeps the tree, on a device that answered as a guest', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  afterEach(leaveInside)

  const inside = (keeper: boolean) => Object.assign(visitedServer(), { unlocked: true, keeper })
  const kept = () => localStorage.getItem(viewerStorageKey('glim'))

  it.each([
    ['another relation', rememberedBeside('aunt')],
    ['nobody they know', rememberedBeside(null)],
    ['a look over it', rememberedLook('uncle', rememberedBeside('aunt'))],
  ])('test_that_answer_is_dropped_and_they_are_asked_who_they_are: %s', async (_, answer) => {
    localStorage.setItem(viewerStorageKey('glim'), answer)
    const { appears, find } = await openLink({ server: inside(true), address: '/t/glim' })

    await appears('who.notNow')
    const store = TestBed.inject(TreeStore)
    expect([store.speaksOfTheTree(), store.hasChosenViewer(), kept()]).toEqual([false, false, null])
    expect(find('entry.side')).toBeNull()
  })

  it('test_it_is_dropped_in_the_visit_in_which_the_passphrase_opens_the_tree', async () => {
    rememberBeside('aunt')
    await openLink({ server: inside(false), address: '/t/glim' })
    const store = TestBed.inject(TreeStore)
    await vi.waitFor(() => expect(store.speaksOfTheTree()).toBe(true))

    await TestBed.inject(TreeGate).unlock(PASSPHRASE)
    await vi.waitFor(() => expect(store.state()).toBe('ready'))
    expect([store.speaksOfTheTree(), store.hasChosenViewer(), kept()]).toEqual([false, false, null])
  })

  it('test_who_they_said_they_are_stays', async () => {
    rememberViewer('aunt')
    const { says } = await openLink({ server: inside(true), address: '/t/glim/tu' })

    await says('you.who', /Ombria/)
    expect(kept()).toBe('aunt')
  })

  it('test_a_guest_keeps_their_answer', async () => {
    rememberBeside('aunt')
    const { says } = await openLink({ server: inside(false), address: '/t/glim/tu' })

    await says('you.who', /Ombria/)
    expect(kept()).toBe(rememberedBeside('aunt'))
  })
})
