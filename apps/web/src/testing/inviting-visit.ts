import { TestBed } from '@angular/core/testing'
import { provideRouter, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { appRoutes } from '../app/app.routes'
import { LanguageService } from '../app/core/i18n/language.service'
import { SNAPSHOT_CACHE } from '../app/core/tree/snapshot_cache'
import type { Language } from '../app/domain/language'
import { installFakeDialog } from './fake-dialog'
import { FakeTreeServer } from './fake-tree-server'
import { FakeTreeWorker } from './fake-tree-worker'
import { i18nTesting } from './i18n-testing'
import { MemorySnapshotCache } from './memory-snapshot-cache'
import { spokenText } from './spoken-text'
import { notAFirstVisit } from './who-is-asked'

interface Handed {
  text?: string
  files?: File[]
}

/** What the device can do with a text: share it and copy it, copy it, or neither. */
export function fakeDevice(can: 'share' | 'copy' | 'nothing') {
  const share = vi.fn<(data: Handed) => Promise<void>>().mockResolvedValue()
  const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue()
  const canShare = (data: Handed) => data.files === undefined
  vi.stubGlobal('navigator', {
    ...(can === 'share' && { share, canShare }),
    ...(can !== 'nothing' && { clipboard: { writeText } }),
  })
  return { share, writeText }
}

/** The whole app at an address of the tree `glim`, open in this browser. */
export async function visitInside(
  address: string,
  server = new FakeTreeServer(),
  language: Language = 'es'
) {
  server.unlocked = true
  notAFirstVisit()
  return visitApp(`/t/glim${address}`, server, language)
}

/** The whole app at any address, on a device as it is and with whatever the server says. */
export async function visitApp(
  address: string,
  server = new FakeTreeServer(),
  language: Language = 'es'
) {
  installFakeDialog()
  vi.stubGlobal('Worker', FakeTreeWorker)
  vi.spyOn(globalThis, 'fetch').mockImplementation(server.fetch)
  TestBed.configureTestingModule({
    imports: [i18nTesting()],
    providers: [
      provideRouter(appRoutes(false), withComponentInputBinding()),
      { provide: SNAPSHOT_CACHE, useValue: new MemorySnapshotCache() },
    ],
  })
  TestBed.inject(LanguageService).choose(language)
  const harness = await RouterTestingHarness.create()
  const host = harness.fixture.nativeElement as HTMLElement
  document.body.append(host)
  const all = (id: string) => [...host.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
  const find = (id: string) => all(id).at(0) ?? null
  const appears = (id: string) =>
    vi.waitFor(() => {
      expect(find(id), id).not.toBeNull()
      return find(id)!
    })
  const press = async (id: string, at = 0) => {
    await appears(id)
    const button = all(id)[at]
    button.focus()
    button.click()
    await harness.fixture.whenStable()
  }
  const says = (id: string, text: string | RegExp) =>
    vi.waitFor(() =>
      typeof text === 'string'
        ? expect(spokenText(find(id))).toBe(text)
        : expect(spokenText(find(id))).toMatch(text)
    )
  const dialog = () => host.querySelector<HTMLDialogElement>('dialog[open]')
  await harness.navigateByUrl(address)
  /** What the app sent about the links, by its method. */
  const sent = () =>
    server.requests
      .filter((one) => one.includes('/invitations'))
      .map((one) => one.replace('/api/v1/trees/glim', ''))
  return { harness, host, server, all, find, appears, press, says, dialog, sent }
}

export function leaveInside(): void {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.replaceChildren()
}
