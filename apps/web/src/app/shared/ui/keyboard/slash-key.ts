import { DOCUMENT, DestroyRef, inject } from '@angular/core'

/** Whatever takes typing keeps its keys. */
const TYPING = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]'

/** `/` goes to the search: from anywhere but a field, with no other key held. */
export function onSlashKey(goToSearch: () => void): void {
  const document = inject(DOCUMENT)
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.defaultPrevented || (event.target as Element | null)?.closest?.(TYPING)) return
    event.preventDefault()
    goToSearch()
  }
  document.addEventListener('keydown', onKey)
  inject(DestroyRef).onDestroy(() => document.removeEventListener('keydown', onKey))
}
