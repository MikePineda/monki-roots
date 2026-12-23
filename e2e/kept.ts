import type { Page } from '@playwright/test'

/** What the device keeps of the tree: IndexedDB records and localStorage keys. */
export const kept = (page: Page) =>
  page.evaluate(async () => {
    const databases = await indexedDB.databases()
    const records: unknown[] = []
    for (const { name } of databases) {
      if (!name?.startsWith('monkiroots')) continue
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(name)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      for (const store of database.objectStoreNames) {
        records.push(
          ...(await new Promise<IDBValidKey[]>((resolve, reject) => {
            const request = database.transaction(store).objectStore(store).getAllKeys()
            request.onsuccess = () => resolve(request.result)
            request.onerror = () => reject(request.error)
          }))
        )
      }
      database.close()
    }
    return {
      records,
      trees: localStorage.getItem('monkiroots:trees'),
      viewers: Object.keys(localStorage).filter((key) => key.includes('viewer')),
    }
  })
