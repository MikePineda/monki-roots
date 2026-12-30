import { TestBed } from '@angular/core/testing'
import { openLink, visitedServer } from '../../../testing/entry-visit'
import { fakeVisitor } from '../../../testing/fake-tree-server'
import { leaveInside } from '../../../testing/inviting-visit'
import { notAFirstVisit, rememberBeside } from '../../../testing/who-is-asked'
import { TreeStore } from '../tree/tree.store'
import { waitingAnswerKey } from './waiting_answers'

describe('a guest who told another relation before the tree was drawn from whom they named', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  afterEach(leaveInside)

  const guest = (personId: string | null) => {
    const server = visitedServer()
    server.unlocked = true
    server.ownVisitor = fakeVisitor({
      identity: { kind: 'other', personId, note: 'Soy su ahijado' },
    })
    return server
  }
  const drawnFrom = () => TestBed.inject(TreeStore).viewer()

  it('test_the_tree_is_drawn_from_that_person_without_asking_again', async () => {
    notAFirstVisit()
    const server = guest('aunt')
    const { says, find } = await openLink({ server, address: '/t/glim/tu' })

    await says('you.who', /Ombria Lucía Ñandrél Vexlantis/)
    expect(drawnFrom()).toBe('aunt')
    expect(find('entry.side')).toBeNull()
    expect(server.saidAnswers).toEqual([])
  })

  it('test_an_answer_that_still_waits_on_the_device_counts_before_the_one_of_the_server', async () => {
    notAFirstVisit()
    localStorage.setItem(
      waitingAnswerKey('glim'),
      JSON.stringify({
        ...{ name: 'Xandor Quibble', side: null },
        identity: { kind: 'other', personId: 'uncle', note: 'Soy su vecino' },
      })
    )
    const server = guest('aunt')
    server.refusedInbox = { status: 503, code: 'E_UNAVAILABLE' }
    await openLink({ server, address: '/t/glim/tu' })

    await vi.waitFor(() => expect(drawnFrom()).toBe('uncle'))
  })

  it('test_whoever_named_nobody_stays_with_the_root', async () => {
    notAFirstVisit()
    const { says } = await openLink({ server: guest(null), address: '/t/glim/tu' })

    await says('you.who', /Zelpha Glimworth Ñandrél/)
    expect(drawnFrom()).toBe('root')
  })

  it('test_a_later_answer_of_this_device_is_never_changed_by_the_one_of_the_server', async () => {
    rememberBeside('uncle')
    const { says } = await openLink({ server: guest('aunt'), address: '/t/glim/tu' })

    await says('you.told', /Soy su ahijado/)
    expect(drawnFrom()).toBe('uncle')
  })
})
