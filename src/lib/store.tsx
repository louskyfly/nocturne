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
import type { Asset, Folder, Notebook, NotebookKind, SavedNotebook } from '../types'
import {
  getMeta,
  loadAll,
  removeAssets,
  removeNotebook,
  replaceAll,
  requestPersistence,
  saveAsset,
  saveAssets,
  saveNotebooks,
  setMeta,
  storageEstimate,
} from './db'
import {
  cloneNotebook,
  collectAssetIds,
  createNotebook as buildNotebook,
  type NotebookDraft,
} from './notebook'
import { assetFromDataUrl, assetFromFile } from './image'
import { uid } from './utils'
import { createWelcomeContent } from './seed'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

interface StoreValue {
  ready: boolean
  notebooks: Notebook[]
  folders: Folder[]
  assets: Record<string, Asset>
  saveState: SaveState
  lastSaved: string | null
  error: string | null
  persisted: boolean
  storage: { usage: number; quota: number } | null
  createNotebook: (draft: NotebookDraft) => Notebook
  updateNotebook: (id: string, updater: (notebook: Notebook) => Notebook) => void
  deleteNotebook: (id: string) => Promise<void>
  duplicateNotebook: (id: string) => Notebook | null
  createFolder: (name: string, kind: NotebookKind) => Folder
  renameFolder: (id: string, name: string) => void
  deleteFolder: (id: string) => void
  moveNotebook: (notebookId: string, folderId?: string) => void
  addAssetFile: (file: File) => Promise<Asset>
  addAssetDataUrl: (dataUrl: string, name?: string) => Promise<Asset>
  addAssetObject: (asset: Asset) => Promise<Asset>
  refreshStorage: () => Promise<void>
  exportBackup: () => SavedNotebook
  importBackup: (backup: SavedNotebook) => Promise<void>
  flush: () => Promise<void>
  dismissError: () => void
}

const StoreContext = createContext<StoreValue | null>(null)

export function useStore(): StoreValue {
  const value = useContext(StoreContext)
  if (!value) throw new Error('useStore doit être utilisé dans StoreProvider')
  return value
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [notebooks, setNotebooks] = useState<Notebook[]>([])
  const [folders, setFolders] = useState<Folder[]>([])
  const [assets, setAssets] = useState<Record<string, Asset>>({})
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [lastSaved, setLastSaved] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [persisted, setPersisted] = useState(false)
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null)

  const notebooksRef = useRef<Notebook[]>([])
  const foldersRef = useRef<Folder[]>([])
  const assetsRef = useRef<Record<string, Asset>>({})
  const pendingRef = useRef<Set<string>>(new Set())
  const revisionsRef = useRef<Map<string, number>>(new Map())
  const saveTimer = useRef<number | null>(null)
  const savingRef = useRef(false)
  const readyRef = useRef(false)

  const applyNotebooks = useCallback((next: Notebook[]) => {
    notebooksRef.current = next
    setNotebooks(next)
  }, [])

  const applyFolders = useCallback((next: Folder[]) => {
    foldersRef.current = next
    setFolders(next)
    void setMeta('folders', next)
  }, [])

  const applyAssets = useCallback((next: Record<string, Asset>) => {
    assetsRef.current = next
    setAssets(next)
  }, [])

  const refreshStorage = useCallback(async () => {
    const estimate = await storageEstimate()
    if (estimate) setStorage(estimate)
  }, [])

  const persistPending = useCallback(async () => {
    if (savingRef.current) {
      if (!saveTimer.current) {
        saveTimer.current = window.setTimeout(() => {
          saveTimer.current = null
          void persistPending()
        }, 260)
      }
      return
    }
    if (saveTimer.current) {
      window.clearTimeout(saveTimer.current)
      saveTimer.current = null
    }
    const ids = [...pendingRef.current]
    if (!ids.length) {
      setSaveState((state) => (state === 'saving' ? 'saved' : state))
      return
    }
    savingRef.current = true
    setSaveState('saving')
    try {
      const entries = ids
        .map((id) => ({
          id,
          revision: revisionsRef.current.get(id) ?? 0,
          doc: notebooksRef.current.find((notebook) => notebook.id === id),
        }))
        .filter((entry): entry is { id: string; revision: number; doc: Notebook } =>
          Boolean(entry.doc),
        )
      await saveNotebooks(entries.map((entry) => entry.doc))
      const removed: string[] = []
      for (const entry of entries) {
        if ((revisionsRef.current.get(entry.id) ?? 0) === entry.revision) {
          pendingRef.current.delete(entry.id)
        }
        if (!notebooksRef.current.some((notebook) => notebook.id === entry.id)) {
          removed.push(entry.id)
        }
      }
      // A save that lands after a deletion must not resurrect the notebook.
      for (const id of removed) await removeNotebook(id)
      setLastSaved(new Date().toISOString())
      setError(null)
      setSaveState(pendingRef.current.size ? 'saving' : 'saved')
      void refreshStorage()
    } catch (caught) {
      console.error(caught)
      setSaveState('error')
      setError(
        'La sauvegarde a échoué. Vérifiez l’espace disponible de votre appareil, puis réessayez.',
      )
    } finally {
      savingRef.current = false
      if (pendingRef.current.size && !saveTimer.current) {
        saveTimer.current = window.setTimeout(() => {
          saveTimer.current = null
          void persistPending()
        }, 260)
      }
    }
  }, [refreshStorage])

  const scheduleSave = useCallback(() => {
    setSaveState('saving')
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = null
      void persistPending()
    }, 550)
  }, [persistPending])

  const markDirty = useCallback(
    (id: string) => {
      revisionsRef.current.set(id, (revisionsRef.current.get(id) ?? 0) + 1)
      pendingRef.current.add(id)
      scheduleSave()
    },
    [scheduleSave],
  )

  useEffect(() => {
    let active = true
    const boot = async () => {
      try {
        const loaded = await loadAll()
        if (!active) return
        let nextNotebooks: Notebook[] = loaded.notebooks
          .map((notebook) => ({ ...notebook, kind: notebook.kind ?? 'memories' }))
          .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        let nextAssets = loaded.assets
        const loadedFolders = (await getMeta<Folder[]>('folders')) ?? []
        foldersRef.current = loadedFolders
        setFolders(loadedFolders)
        const alreadySeeded = await getMeta<boolean>('seeded')
        if (!nextNotebooks.length && !alreadySeeded) {
          const welcome = createWelcomeContent()
          nextNotebooks = [welcome.notebook]
          nextAssets = welcome.assets
          await saveNotebooks(nextNotebooks)
          await saveAssets(welcome.assets)
          await setMeta('seeded', true)
        }
        applyNotebooks(nextNotebooks)
        applyAssets(Object.fromEntries(nextAssets.map((asset) => [asset.id, asset])))
        setLastSaved(
          nextNotebooks.reduce((latest, notebook) => {
            return notebook.updatedAt > latest ? notebook.updatedAt : latest
          }, nextNotebooks[0]?.updatedAt ?? ''),
        )
        void requestPersistence().then(setPersisted)
        void refreshStorage()
      } catch (caught) {
        console.error(caught)
        setError(
          'Impossible d’ouvrir la bibliothèque. Le stockage local du navigateur est peut-être bloqué.',
        )
      } finally {
        if (active) {
          readyRef.current = true
          setReady(true)
        }
      }
    }
    void boot()
    return () => {
      active = false
    }
  }, [applyAssets, applyNotebooks, refreshStorage])

  useEffect(() => {
    const onHide = () => {
      if (!pendingRef.current.size) return
      const docs = [...pendingRef.current]
        .map((id) => notebooksRef.current.find((notebook) => notebook.id === id))
        .filter((notebook): notebook is Notebook => Boolean(notebook))
      if (docs.length) void saveNotebooks(docs)
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') onHide()
    }
    window.addEventListener('pagehide', onHide)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', onHide)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  const createNotebook = useCallback(
    (draft: NotebookDraft) => {
      const notebook = buildNotebook(draft)
      const next = [notebook, ...notebooksRef.current]
      applyNotebooks(next)
      markDirty(notebook.id)
      return notebook
    },
    [applyNotebooks, markDirty],
  )

  const updateNotebook = useCallback(
    (id: string, updater: (notebook: Notebook) => Notebook) => {
      const current = notebooksRef.current
      const index = current.findIndex((notebook) => notebook.id === id)
      if (index === -1) return
      const updated = { ...updater(current[index]), updatedAt: new Date().toISOString() }
      const next = [...current]
      next[index] = updated
      applyNotebooks(next)
      markDirty(id)
    },
    [applyNotebooks, markDirty],
  )

  const deleteNotebook = useCallback(
    async (id: string) => {
      const next = notebooksRef.current.filter((notebook) => notebook.id !== id)
      applyNotebooks(next)
      pendingRef.current.delete(id)
      try {
        await removeNotebook(id)
        const used = collectAssetIds(next)
        const orphanIds = Object.keys(assetsRef.current).filter((assetId) => !used.has(assetId))
        if (orphanIds.length) {
          await removeAssets(orphanIds)
          const nextAssets = { ...assetsRef.current }
          orphanIds.forEach((assetId) => delete nextAssets[assetId])
          applyAssets(nextAssets)
        }
        setSaveState('saved')
        setLastSaved(new Date().toISOString())
      } catch (caught) {
        console.error(caught)
        setError('La suppression du carnet a échoué. Réessayez.')
      }
    },
    [applyAssets, applyNotebooks],
  )

  const duplicateNotebook = useCallback(
    (id: string) => {
      const source = notebooksRef.current.find((notebook) => notebook.id === id)
      if (!source) return null
      const copy = cloneNotebook(source)
      applyNotebooks([copy, ...notebooksRef.current])
      markDirty(copy.id)
      return copy
    },
    [applyNotebooks, markDirty],
  )

  const createFolder = useCallback(
    (name: string, kind: NotebookKind) => {
      const folder: Folder = {
        id: uid('folder'),
        name: name.trim() || 'Nouveau dossier',
        kind,
        createdAt: new Date().toISOString(),
      }
      applyFolders([...foldersRef.current, folder])
      return folder
    },
    [applyFolders],
  )

  const renameFolder = useCallback(
    (id: string, name: string) => {
      const trimmed = name.trim()
      if (!trimmed) return
      applyFolders(
        foldersRef.current.map((folder) => (folder.id === id ? { ...folder, name: trimmed } : folder)),
      )
    },
    [applyFolders],
  )

  const deleteFolder = useCallback(
    (id: string) => {
      applyFolders(foldersRef.current.filter((folder) => folder.id !== id))
      const affected = notebooksRef.current.filter((notebook) => notebook.folderId === id)
      const next = notebooksRef.current.map((notebook) =>
        notebook.folderId === id ? { ...notebook, folderId: undefined } : notebook,
      )
      applyNotebooks(next)
      affected.forEach((notebook) => markDirty(notebook.id))
      const updated = next.filter((notebook) => affected.some((item) => item.id === notebook.id))
      if (updated.length) void saveNotebooks(updated)
    },
    [applyFolders, applyNotebooks, markDirty],
  )

  const moveNotebook = useCallback(
    (notebookId: string, folderId?: string) => {
      const next = notebooksRef.current.map((item) =>
        item.id === notebookId
          ? { ...item, folderId, updatedAt: new Date().toISOString() }
          : item,
      )
      applyNotebooks(next)
      markDirty(notebookId)
      const saved = next.find((item) => item.id === notebookId)
      if (saved) void saveNotebooks([saved])
    },
    [applyNotebooks, markDirty],
  )

  const addAssetObject = useCallback(
    async (asset: Asset) => {
      await saveAsset(asset)
      applyAssets({ ...assetsRef.current, [asset.id]: asset })
      void refreshStorage()
      return asset
    },
    [applyAssets, refreshStorage],
  )

  const addAssetFile = useCallback(
    async (file: File) => {
      const asset = await assetFromFile(file)
      return addAssetObject(asset)
    },
    [addAssetObject],
  )

  const addAssetDataUrl = useCallback(
    async (dataUrl: string, name?: string) => {
      const asset = await assetFromDataUrl(dataUrl, name)
      return addAssetObject(asset)
    },
    [addAssetObject],
  )

  const exportBackup = useCallback((): SavedNotebook => {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      notebooks: notebooksRef.current,
      assets: Object.values(assetsRef.current),
      folders: foldersRef.current,
    }
  }, [])

  const importBackup = useCallback(
    async (backup: SavedNotebook) => {
      if (!backup || !Array.isArray(backup.notebooks) || !Array.isArray(backup.assets)) {
        throw new Error('Ce fichier de sauvegarde n’est pas valide.')
      }
      const importedAssets = new Map<string, Asset>()
      for (const asset of backup.assets) {
        if (asset?.id && asset.dataUrl) importedAssets.set(asset.id, asset)
      }
      const usedTitles = new Set(notebooksRef.current.map((notebook) => notebook.title))
      const importedNotebooks = backup.notebooks.map((notebook) => {
        const copy = cloneNotebook(notebook)
        const baseTitle = notebook.title?.trim() || copy.title.replace(/ \(copie\)$/, '')
        if (usedTitles.has(baseTitle)) {
          let candidate = `${baseTitle} (importé)`
          let suffix = 2
          while (usedTitles.has(candidate)) {
            candidate = `${baseTitle} (importé ${suffix})`
            suffix += 1
          }
          copy.title = candidate
        } else {
          copy.title = baseTitle
        }
        usedTitles.add(copy.title)
        return copy
      })
      const nextAssets = { ...assetsRef.current }
      importedAssets.forEach((asset, id) => {
        nextAssets[id] = asset
      })
      const importedFolders = Array.isArray(backup.folders)
        ? backup.folders.filter(
            (folder) => folder?.id && folder?.name && (folder.kind === 'memories' || folder.kind === 'inspiration'),
          )
        : []
      const knownFolderIds = new Set(foldersRef.current.map((folder) => folder.id))
      const mergedFolders = [...foldersRef.current]
      for (const folder of importedFolders) {
        if (!knownFolderIds.has(folder.id)) {
          mergedFolders.push(folder)
          knownFolderIds.add(folder.id)
        }
      }
      const nextNotebooks = [...importedNotebooks, ...notebooksRef.current]
      await saveAssets([...importedAssets.values()])
      await saveNotebooks(importedNotebooks)
      applyAssets(nextAssets)
      applyNotebooks(nextNotebooks)
      if (mergedFolders.length !== foldersRef.current.length) {
        applyFolders(mergedFolders)
      }
      setSaveState('saved')
      setLastSaved(new Date().toISOString())
      void refreshStorage()
    },
    [applyAssets, applyFolders, applyNotebooks, refreshStorage],
  )

  const flush = useCallback(async () => {
    let attempts = 0
    while (savingRef.current && attempts < 100) {
      await new Promise((resolve) => window.setTimeout(resolve, 50))
      attempts += 1
    }
    await persistPending()
    if (pendingRef.current.size) await persistPending()
  }, [persistPending])

  const value = useMemo<StoreValue>(
    () => ({
      ready,
      notebooks,
      folders,
      assets,
      saveState,
      lastSaved,
      error,
      persisted,
      storage,
      createNotebook,
      updateNotebook,
      deleteNotebook,
      duplicateNotebook,
      createFolder,
      renameFolder,
      deleteFolder,
      moveNotebook,
      addAssetFile,
      addAssetDataUrl,
      addAssetObject,
      refreshStorage,
      exportBackup,
      importBackup,
      flush,
      dismissError: () => setError(null),
    }),
    [
      ready,
      notebooks,
      folders,
      assets,
      saveState,
      lastSaved,
      error,
      persisted,
      storage,
      createNotebook,
      updateNotebook,
      deleteNotebook,
      duplicateNotebook,
      createFolder,
      renameFolder,
      deleteFolder,
      moveNotebook,
      addAssetFile,
      addAssetDataUrl,
      addAssetObject,
      refreshStorage,
      exportBackup,
      importBackup,
      flush,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export { uid, replaceAll }
