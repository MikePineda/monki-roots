import { viewerStorageKey } from '../app/core/tree/viewer.storage'
import { rememberedBeside } from '../app/domain/tree/remembered_viewer'
import { NOBODY_CHOSEN } from '../app/domain/tree/viewer_choice'

/**
 * A device that was asked who it is on an earlier visit and said "not now", for a test
 * about something else: the tree is seen as its root and nothing is asked first. Opening
 * a locked tree forgets it, as closing does: answer with `sayNotNow` there.
 */
export function notAFirstVisit(slug = 'glim'): void {
  localStorage.setItem(viewerStorageKey(slug), NOBODY_CHOSEN)
}

/** A device that said who it is on an earlier visit. */
export function rememberViewer(personId: string, slug = 'glim'): void {
  localStorage.setItem(viewerStorageKey(slug), personId)
}

/**
 * "Not now" to the question of a first visit, for a test that enters a tree on its way to
 * something else: the tree stays as its root sees it.
 */
export async function sayNotNow(host: HTMLElement): Promise<void> {
  const notNow = await vi.waitFor(() => {
    const button = host.querySelector<HTMLButtonElement>('[data-testid="who.notNow"]')
    expect(button, 'the question of a first visit').not.toBeNull()
    return button!
  })
  notNow.click()
}

/** A guest who is something else to the family and named a person of the tree, or nobody. */
export function rememberBeside(personId: string | null, slug = 'glim'): void {
  localStorage.setItem(viewerStorageKey(slug), rememberedBeside(personId))
}
