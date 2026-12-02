import type { Asset, Notebook } from '../types'

const DB_NAME = 'feuillets'
const DB_VERSION = 1
const NOTEBOOKS = 'notebooks'
const ASSETS = 'assets'
const META = 'meta'

let dbPromise: Promise<IDBDatabase> | null = null

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(NOTEBOOKS)) {
        db.createObjectStore(NOTEBOOKS, { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains(ASSETS)) {
        db.createObjectStore(ASSETS, { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains(META)) {
        db.createObjectStore(META)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB indisponible'))
    request.onblocked = () => reject(new Error('Base de données verrouillée'))
  })
  return dbPromise
}

function requestAsPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error ?? new Error('Transaction annulée'))
  })
}

export async function loadAll(): Promise<{ notebooks: Notebook[]; assets: Asset[] }> {
  const db = await openDB()
  const tx = db.transaction([NOTEBOOKS, ASSETS], 'readonly')
  const notebooks = await requestAsPromise(tx.objectStore(NOTEBOOKS).getAll() as IDBRequest<Notebook[]>)
  const assets = await requestAsPromise(tx.objectStore(ASSETS).getAll() as IDBRequest<Asset[]>)
  await transactionDone(tx)
  return { notebooks, assets }
}

export async function saveNotebook(notebook: Notebook): Promise<void> {
  const db = await openDB()
  const tx = db.transaction(NOTEBOOKS, 'readwrite')
  tx.objectStore(NOTEBOOKS).put(notebook)
  await transactionDone(tx)
}

export async function saveNotebooks(notebooks: Notebook[]): Promise<void> {
  if (!notebooks.length) return
  const db = await openDB()
  const tx = db.transaction(NOTEBOOKS, 'readwrite')
  const store = tx.objectStore(NOTEBOOKS)
  for (const notebook of notebooks) store.put(notebook)
  await transactionDone(tx)
}

export async function removeNotebook(id: string): Promise<void> {
  const db = await openDB()
  const tx = db.transaction(NOTEBOOKS, 'readwrite')
  tx.objectStore(NOTEBOOKS).delete(id)
  await transactionDone(tx)
}

export async function saveAsset(asset: Asset): Promise<void> {
  const db = await openDB()
  const tx = db.transaction(ASSETS, 'readwrite')
  tx.objectStore(ASSETS).put(asset)
  await transactionDone(tx)
}

export async function saveAssets(assets: Asset[]): Promise<void> {
  if (!assets.length) return
  const db = await openDB()
  const tx = db.transaction(ASSETS, 'readwrite')
  const store = tx.objectStore(ASSETS)
  for (const asset of assets) store.put(asset)
  await transactionDone(tx)
}

export async function removeAssets(ids: string[]): Promise<void> {
  if (!ids.length) return
  const db = await openDB()
  const tx = db.transaction(ASSETS, 'readwrite')
  const store = tx.objectStore(ASSETS)
  for (const id of ids) store.delete(id)
  await transactionDone(tx)
}

export async function replaceAll(notebooks: Notebook[], assets: Asset[]): Promise<void> {
  const db = await openDB()
  const tx = db.transaction([NOTEBOOKS, ASSETS], 'readwrite')
  tx.objectStore(NOTEBOOKS).clear()
  tx.objectStore(ASSETS).clear()
  for (const notebook of notebooks) tx.objectStore(NOTEBOOKS).put(notebook)
  for (const asset of assets) tx.objectStore(ASSETS).put(asset)
  await transactionDone(tx)
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const db = await openDB()
  const tx = db.transaction(META, 'readonly')
  const value = await requestAsPromise(tx.objectStore(META).get(key) as IDBRequest<T | undefined>)
  await transactionDone(tx)
  return value
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  const db = await openDB()
  const tx = db.transaction(META, 'readwrite')
  tx.objectStore(META).put(value, key)
  await transactionDone(tx)
}

export async function requestPersistence(): Promise<boolean> {
  if (!navigator.storage?.persist) return false
  try {
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  if (!navigator.storage?.estimate) return null
  try {
    const estimate = await navigator.storage.estimate()
    return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 }
  } catch {
    return null
  }
}
