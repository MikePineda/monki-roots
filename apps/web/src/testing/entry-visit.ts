import { Location } from '@angular/common'
import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { encodeSnapshot } from '@monkiroots/shared'
import type { Language } from '../app/domain/language'
import { FakeTreeServer } from './fake-tree-server'
import { visitApp } from './inviting-visit'
import { FAKE_SECRET } from './visitor-requests'
import { visitingFamily } from './visiting-family'

export const ENTRY = '/t/glim/invitacion'

/** The server of a family whose relatives are asked who they are. */
export function visitedServer(): FakeTreeServer {
  const server = new FakeTreeServer()
  server.snapshot = encodeSnapshot(visitingFamily(), '2026-01-01T00:00:00Z')
  return server
}

/** The app opened by a link of the family, on a device that never saw the tree. */
export async function openLink({
  server = visitedServer(),
  language = 'es' as Language,
  address = `${ENTRY}#${FAKE_SECRET}`,
} = {}) {
  // jsdom has no layout, and so no way to scroll to an element.
  const broughtInSight: Element[] = []
  Element.prototype.scrollIntoView = function (this: Element) {
    broughtInSight.push(this)
  }
  const visit = await visitApp(address, server, language)
  const { harness, find, appears, press } = visit
  const location = TestBed.inject(Location)
  // The app does this with its first navigation, which the harness does not make.
  TestBed.inject(Router).setUpLocationChangeListener()

  const type = async (id: string, text: string) => {
    const field = (await appears(id)).querySelector<HTMLInputElement>('input, textarea')!
    field.focus()
    field.value = text
    field.dispatchEvent(new Event('input'))
    await harness.fixture.whenStable()
  }
  const back = async () => {
    location.back()
    await harness.fixture.whenStable()
  }
  /** As far as the question of the name, from the welcome. */
  const comeIn = async (side = 'unknown') => {
    await press('entry.enter')
    await press(`entry.side.${side}`)
    await appears('entry.name')
  }
  const title = () => find('entry.title')
  return {
    ...{ ...visit, type, back, comeIn, title, broughtInSight },
    url: () => TestBed.inject(Router).url,
    /** Whether the link is in the address; the link itself is never printed. */
    hasLinkInAddress: () =>
      [location.path(true), TestBed.inject(Router).url].some((one) => one.includes('#')),
  }
}
