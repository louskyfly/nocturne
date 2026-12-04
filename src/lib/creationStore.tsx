// Espace création : cartes de prompts, d'idées et de moodboards.
// Base IndexedDB à part (« nocturne-creation ») pour que les images des cartes
// ne soient jamais touchées par le nettoyage des carnets.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Asset } from '../types'
import { uid } from './utils'

export type CardKind = 'prompt' | 'idea' | 'moodboard'

export interface CardCredit {
  creator: string
  license: string
  sourceUrl?: string
}

export interface CreationCard {
  id: string
  kind: CardKind
  title: string
  text: string
  tags: string[]
  color: string
  pinned?: boolean
  imageIds: string[]
  palette?: string[]
  concepts?: string[]
  credits?: CardCredit[]
  createdAt: string
  updatedAt: string
}

export const CARD_COLORS = ['#b76548', '#c3a071', '#7b8a71', '#6f7f96', '#8e6a8a', '#d8c7b3']

const DB_NAME = 'nocturne-creation'
const CARDS = 'cards'
const IMAGES = 'images'

let dbPromise: Promise<IDBDatabase> | null = null
function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(CARDS)) db.createObjectStore(CARDS, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(IMAGES)) db.createObjectStore(IMAGES, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Stockage indisponible'))
  })
  return dbPromise
}

function done(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

function getAll<T>(store: string): Promise<T[]> {
  return openDB().then(
    (db) =>
      new Promise<T[]>((resolve, reject) => {
        const request = db.transaction(store, 'readonly').objectStore(store).getAll()
        request.onsuccess = () => resolve(request.result as T[])
        request.onerror = () => reject(request.error)
      }),
  )
}

async function put(store: string, values: unknown[]) {
  if (!values.length) return
  const db = await openDB()
  const tx = db.transaction(store, 'readwrite')
  for (const value of values) tx.objectStore(store).put(value)
  await done(tx)
}

async function remove(store: string, ids: string[]) {
  if (!ids.length) return
  const db = await openDB()
  const tx = db.transaction(store, 'readwrite')
  for (const id of ids) tx.objectStore(store).delete(id)
  await done(tx)
}

export type CardDraft = Partial<Omit<CreationCard, 'id' | 'createdAt' | 'updatedAt'>> & { kind: CardKind }

interface CreationValue {
  ready: boolean
  cards: CreationCard[]
  images: Record<string, Asset>
  addImages: (assets: Asset[]) => Promise<void>
  createCard: (draft: CardDraft) => CreationCard
  updateCard: (id: string, patch: Partial<CreationCard>) => void
  deleteCard: (id: string) => void
}

const CreationContext = createContext<CreationValue | null>(null)

export function useCreation(): CreationValue {
  const value = useContext(CreationContext)
  if (!value) throw new Error('useCreation hors du CreationProvider')
  return value
}

export function CreationProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [cards, setCards] = useState<CreationCard[]>([])
  const [images, setImages] = useState<Record<string, Asset>>({})
  const cardsRef = useRef(cards)
  const imagesRef = useRef(images)
  cardsRef.current = cards
  imagesRef.current = images

  useEffect(() => {
    let alive = true
    Promise.all([getAll<CreationCard>(CARDS), getAll<Asset>(IMAGES)])
      .then(([loadedCards, loadedImages]) => {
        if (!alive) return
        setCards(loadedCards)
        setImages(Object.fromEntries(loadedImages.map((image) => [image.id, image])))
      })
      .catch((error) => console.error(error))
      .finally(() => alive && setReady(true))
    return () => {
      alive = false
    }
  }, [])

  const addImages = useCallback(async (assets: Asset[]) => {
    await put(IMAGES, assets)
    const next = { ...imagesRef.current }
    for (const asset of assets) next[asset.id] = asset
    imagesRef.current = next
    setImages(next)
  }, [])

  const createCard = useCallback((draft: CardDraft) => {
    const now = new Date().toISOString()
    const card: CreationCard = {
      title: '',
      text: '',
      tags: [],
      color: CARD_COLORS[draft.kind === 'prompt' ? 3 : draft.kind === 'idea' ? 1 : 0],
      imageIds: [],
      ...draft,
      id: uid('card'),
      createdAt: now,
      updatedAt: now,
    }
    const next = [card, ...cardsRef.current]
    cardsRef.current = next
    setCards(next)
    void put(CARDS, [card])
    return card
  }, [])

  const updateCard = useCallback((id: string, patch: Partial<CreationCard>) => {
    let saved: CreationCard | null = null
    const next = cardsRef.current.map((card) => {
      if (card.id !== id) return card
      saved = { ...card, ...patch, id, updatedAt: new Date().toISOString() }
      return saved
    })
    cardsRef.current = next
    setCards(next)
    if (saved) void put(CARDS, [saved])
    const used = new Set(next.flatMap((card) => card.imageIds))
    const orphans = Object.keys(imagesRef.current).filter((imageId) => !used.has(imageId))
    if (orphans.length && patch.imageIds) {
      void remove(IMAGES, orphans)
      const nextImages = { ...imagesRef.current }
      orphans.forEach((imageId) => delete nextImages[imageId])
      imagesRef.current = nextImages
      setImages(nextImages)
    }
  }, [])

  const deleteCard = useCallback((id: string) => {
    const next = cardsRef.current.filter((card) => card.id !== id)
    cardsRef.current = next
    setCards(next)
    void remove(CARDS, [id])
    const used = new Set(next.flatMap((card) => card.imageIds))
    const orphans = Object.keys(imagesRef.current).filter((imageId) => !used.has(imageId))
    if (orphans.length) {
      void remove(IMAGES, orphans)
      const nextImages = { ...imagesRef.current }
      orphans.forEach((imageId) => delete nextImages[imageId])
      imagesRef.current = nextImages
      setImages(nextImages)
    }
  }, [])

  const value = useMemo(
    () => ({ ready, cards, images, addImages, createCard, updateCard, deleteCard }),
    [ready, cards, images, addImages, createCard, updateCard, deleteCard],
  )
  return <CreationContext.Provider value={value}>{children}</CreationContext.Provider>
}
