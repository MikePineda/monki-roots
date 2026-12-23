import type { CachedSnapshot, SnapshotCache, SnapshotChange } from './snapshot_cache'

export const SNAPSHOT_DATABASE = 'monkiroots'
const STORE = 'snapshots'

/** One record per tree in IndexedDB. */
export class IndexedDbSnapshotCache implements SnapshotCache {
  #database: Promise<IDBDatabase> | null = null

  async read(slug: string): Promise<CachedSnapshot | null> {
    try {
      const store = await this.#store('readonly')
      return ((await settled(store.get(slug))) as CachedSnapshot | undefined) ?? null
    } catch {
      return null
    }
  }

  async save(entry: CachedSnapshot): Promise<void> {
    try {
      const store = await this.#store('readwrite')
      store.put(entry)
      await committed(store.transaction)
    } catch {
      // Private mode or no room left: the tree is downloaded again next time.
    }
  }

  async update(slug: string, change: SnapshotChange): Promise<void> {
    try {
      // One transaction: another tab waits for its end, and it ends by itself if this one
      // waited for anything else than the record.
      const store = await this.#store('readwrite')
      const done = committed(store.transaction)
      const reading = store.get(slug)
      reading.onsuccess = () => {
        const next = change((reading.result as CachedSnapshot | undefined) ?? null)
        if (next !== null) store.put(next)
      }
      await done
    } catch {
      // As with `save`.
    }
  }

  /** A lock must wipe: when the record cannot be deleted, the whole database goes. */
  async delete(slug: string): Promise<void> {
    try {
      const store = await this.#store('readwrite')
      store.delete(slug)
      await committed(store.transaction)
    } catch {
      await this.#drop()
    }
  }

  async #store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
    this.#database ??= openDatabase(() => (this.#database = null))
    try {
      return (await this.#database).transaction(STORE, mode).objectStore(STORE)
    } catch (error) {
      // Opened again next time.
      this.#database = null
      throw error
    }
  }

  async #drop(): Promise<void> {
    try {
      const database = this.#database
      this.#database = null
      if (database) (await database).close()
      await settled(indexedDB.deleteDatabase(SNAPSHOT_DATABASE))
    } catch {
      // No storage at all, so nothing is kept either.
    }
  }
}

async function openDatabase(onClosed: () => void): Promise<IDBDatabase> {
  // Reading `indexedDB` itself may throw where storage is blocked.
  const request = indexedDB.open(SNAPSHOT_DATABASE, 1)
  request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'slug' })
  const database = await settled(request)
  database.onclose = onClosed
  // Another tab drops or upgrades the database: do not stand in its way.
  database.onversionchange = () => {
    database.close()
    onClosed()
  }
  return database
}

function settled<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function committed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error)
    transaction.onerror = () => reject(transaction.error)
  })
}
