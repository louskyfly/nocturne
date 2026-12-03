import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  LayoutGrid,
  Loader2,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  PenLine,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import type { ElementType, Page, PageElement, Place } from '../types'
import { useStore } from '../lib/store'
import { useMediaQuery } from '../lib/useMediaQuery'
import {
  createElement,
  createPage,
  nextZ,
  notebookStats,
} from '../lib/notebook'
import { createMapSnapshot } from '../lib/geo'
import { Book } from './Book'
import { Cover } from './Cover'
import { Inspector } from './Inspector'
import { NotebookToolbar } from './NotebookToolbar'
import { PagesPanel } from './PagesPanel'
import { ExportDialog } from './ExportDialog'
import { NotebookDialog } from './NotebookDialog'
import { DrawingModal } from './DrawingModal'
import { StylusPad } from './StylusPad'
import { MoodboardStudio } from './MoodboardStudio'
import { PlacePicker } from './PlacePicker'
import { Modal, Spinner, useToast } from './Ui'
import { clamp, cx, formatDate, formatUpdated, uid } from '../lib/utils'

interface DrawingState {
  open: boolean
  elementId?: string
  pageIndex: number
}

export function NotebookView({
  notebookId,
  initialPage,
  onBack,
  onOpenMap,
  onOpenSearch,
}: {
  notebookId: string
  initialPage?: number
  onBack: () => void
  onOpenMap: () => void
  onOpenSearch: () => void
}) {
  const store = useStore()
  const { toast } = useToast()
  const notebook = store.notebooks.find((item) => item.id === notebookId) ?? null
  const spread = useMediaQuery('(min-width: 920px) and (min-height: 540px)')
  const wide = useMediaQuery('(min-width: 1220px)')
  const [pageIndex, setPageIndex] = useState(() => clamp(initialPage ?? 0, 0, Math.max(0, (notebook?.pages.length ?? 1) - 1)))
  const [editMode, setEditMode] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [inspectorOpen, setInspectorOpen] = useState(false)
  const [pagesOpen, setPagesOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [coverOpen, setCoverOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [focusMode, setFocusMode] = useState(false)
  const [drawing, setDrawing] = useState<DrawingState | null>(null)
  const [mapPickerOpen, setMapPickerOpen] = useState(false)
  const [mapBusy, setMapBusy] = useState(false)
  const [stylusOpen, setStylusOpen] = useState(false)
  const [moodboardOpen, setMoodboardOpen] = useState(false)
  const [importing, setImporting] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const photoInputRef = useRef<HTMLInputElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const dragDepth = useRef(0)
  const initialRouteRef = useRef<string | null>(null)

  useEffect(() => {
    if (!notebook) return
    const key = `${notebookId}:${initialPage ?? 0}`
    if (initialRouteRef.current === key) return
    initialRouteRef.current = key
    setPageIndex(clamp(initialPage ?? 0, 0, notebook.pages.length - 1))
    setSelectedId(null)
  }, [notebook, notebookId, initialPage])

  useEffect(() => {
    if (!notebook) return
    if (pageIndex > notebook.pages.length - 1) {
      setPageIndex(Math.max(0, notebook.pages.length - 1))
    }
  }, [notebook, pageIndex])

  useEffect(() => {
    if (!menuOpen) return
    const close = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [menuOpen])

  useEffect(() => {
    if (!notebook) return
    const target = `#/carnet/${notebook.id}/${pageIndex}`
    if (window.location.hash !== target) {
      window.history.replaceState(null, '', target)
    }
  }, [notebook, pageIndex])

  const pages = notebook?.pages ?? []
  const activePage: Page | undefined = pages[clamp(pageIndex, 0, Math.max(0, pages.length - 1))]
  const selectedElement = activePage?.elements.find((element) => element.id === selectedId) ?? null
  const stats = useMemo(() => (notebook ? notebookStats(notebook) : null), [notebook])

  const clearSelection = useCallback(() => {
    setSelectedId(null)
    setInspectorOpen(false)
  }, [])

  const updatePage = useCallback(
    (index: number, updater: (page: Page) => Page) => {
      if (!notebook) return
      store.updateNotebook(notebook.id, (current) => ({
        ...current,
        pages: current.pages.map((page, pageIdx) =>
          pageIdx === index ? { ...updater(page), updatedAt: new Date().toISOString() } : page,
        ),
      }))
    },
    [notebook, store],
  )

  const updateActivePage = useCallback(
    (patch: Partial<Page>) => {
      updatePage(pageIndex, (page) => ({ ...page, ...patch }))
    },
    [pageIndex, updatePage],
  )

  const updateElement = useCallback(
    (elementId: string, patch: Partial<PageElement>) => {
      updatePage(pageIndex, (page) => ({
        ...page,
        elements: page.elements.map((element) =>
          element.id === elementId ? { ...element, ...patch } : element,
        ),
      }))
    },
    [pageIndex, updatePage],
  )

  const selectElement = useCallback(
    (targetPage: number, elementId: string | null) => {
      setPageIndex(clamp(targetPage, 0, pages.length - 1))
      setSelectedId(elementId)
      if (elementId) {
        if (!wide) setInspectorOpen(true)
      } else if (!wide) {
        setInspectorOpen(false)
      }
    },
    [pages.length, wide],
  )

  const goPrev = useCallback(() => {
    if (!notebook) return
    const base = spread ? pageIndex - (pageIndex % 2) : pageIndex
    const target = Math.max(0, base - (spread ? 2 : 1))
    if (target === pageIndex && !spread) return
    clearSelection()
    setPageIndex(target)
  }, [notebook, pageIndex, spread, clearSelection])

  const goNext = useCallback(() => {
    if (!notebook) return
    const base = spread ? pageIndex - (pageIndex % 2) : pageIndex
    const target = Math.min(notebook.pages.length - 1, base + (spread ? 2 : 1))
    if (target === pageIndex && !spread) return
    if (spread && base + 2 > notebook.pages.length - 1) return
    clearSelection()
    setPageIndex(target)
  }, [notebook, pageIndex, spread, clearSelection])

  const addElement = useCallback(
    (type: ElementType) => {
      if (!activePage) return
      let partial: Partial<PageElement> = {}
      if (type === 'date') partial = { text: activePage.date ?? new Date().toISOString().slice(0, 10) }
      if (type === 'place') partial = { text: activePage.place?.name ?? 'Quelque part' }
      if (type === 'caption') partial = { text: '' }
      if (type === 'text') partial = { text: 'Écrivez ici vos souvenirs…' }
      if (type === 'heading') partial = { text: 'Un nouveau titre' }
      if (type === 'quote') partial = { text: '« Une phrase à garder. »' }
      if (type === 'sticker') {
        const palette = ['#9c5741', '#5f715b', '#a97c3f', '#66465a']
        partial = { stickerColor: palette[Math.floor(Math.random() * palette.length)], rotation: -4 }
      }
      const element = createElement(type, partial, nextZ(activePage))
      updatePage(pageIndex, (page) => ({ ...page, elements: [...page.elements, element] }))
      setSelectedId(element.id)
      if (!wide) setInspectorOpen(true)
    },
    [activePage, pageIndex, updatePage, wide],
  )

  const importPhotos = useCallback(
    async (files: File[]) => {
      if (!files.length) return
      setImporting(true)
      const target = pageIndex
      const targetPage = pages[target]
      if (!targetPage) {
        setImporting(false)
        return
      }
      try {
        const newElements: PageElement[] = []
        let z = nextZ(targetPage)
        for (let index = 0; index < files.length; index += 1) {
          const file = files[index]
          const asset = await store.addAssetFile(file)
          const aspect = asset.width / Math.max(1, asset.height)
          let width = 0.62
          let height = (width * 1000) / (aspect * 1414)
          if (height > 0.66) {
            height = 0.66
            width = (height * aspect * 1414) / 1000
          }
          if (height < 0.16) {
            height = 0.16
            width = (height * aspect * 1414) / 1000
          }
          const offset = index % 4
          const element = createElement(
            'photo',
            {
              assetId: asset.id,
              w: Math.min(0.78, width),
              h: height,
              x: clamp(0.14 + offset * 0.035, 0.04, 0.9 - width),
              y: clamp(0.18 + offset * 0.035, 0.04, 0.9 - height),
              rotation: index % 2 === 0 ? -1.2 : 1.4,
              photoStyle: files.length === 1 ? 'polaroid' : 'classic',
            },
            z,
          )
          z += 1
          newElements.push(element)
        }
        updatePage(target, (page) => ({ ...page, elements: [...page.elements, ...newElements] }))
        setSelectedId(newElements[newElements.length - 1]?.id ?? null)
        if (!wide) setInspectorOpen(true)
        toast(
          newElements.length > 1
            ? `${newElements.length} photos ajoutées à la page.`
            : 'Photo ajoutée à la page.',
        )
      } catch (error) {
        toast((error as Error).message || 'L’import de la photo a échoué.', 'error')
      } finally {
        setImporting(false)
        if (photoInputRef.current) photoInputRef.current.value = ''
      }
    },
    [pageIndex, pages, store, toast, updatePage, wide],
  )

  const onPhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    void importPhotos(files)
  }

  const addMapFrom = useCallback(
    async (place: Place, targetIndex = pageIndex) => {
      setMapBusy(true)
      try {
        const asset = await createMapSnapshot(place, 12)
        await store.addAssetObject(asset)
        const aspect = asset.width / asset.height
        const width = 0.66
        const height = (width * 1000) / (aspect * 1414)
        const targetPage = pages[targetIndex]
        if (!targetPage) return
        const element = createElement(
          'map',
          {
            assetId: asset.id,
            mapPlace: place,
            mapZoom: 12,
            w: width,
            h: Math.min(0.6, height),
            x: 0.17,
            y: 0.26,
          },
          nextZ(targetPage),
        )
        updatePage(targetIndex, (page) => ({
          ...page,
          elements: [...page.elements, element],
          place: page.place ?? place,
        }))
        setSelectedId(element.id)
        toast('Extrait de carte ajouté.')
      } catch (error) {
        console.error(error)
        toast('Impossible de créer l’extrait de carte. Vérifiez votre connexion.', 'error')
      } finally {
        setMapBusy(false)
      }
    },
    [pageIndex, pages, store, toast, updatePage],
  )

  const addMapFromPage = useCallback(() => {
    if (!activePage?.place) {
      toast('Ajoutez d’abord un lieu à cette page.', 'warning')
      return
    }
    void addMapFrom(activePage.place, pageIndex)
  }, [activePage, addMapFrom, pageIndex, toast])

  const deleteElement = (elementId: string) => {
    updatePage(pageIndex, (page) => ({
      ...page,
      elements: page.elements.filter((element) => element.id !== elementId),
    }))
    setSelectedId(null)
    toast('Élément supprimé.')
  }

  const duplicateElement = (elementId: string) => {
    if (!activePage) return
    const source = activePage.elements.find((element) => element.id === elementId)
    if (!source) return
    const copy: PageElement = {
      ...source,
      id: uid('el'),
      x: clamp(source.x + 0.03, -0.1, 0.9),
      y: clamp(source.y + 0.03, -0.1, 0.9),
      z: nextZ(activePage),
      createdAt: new Date().toISOString(),
    }
    updatePage(pageIndex, (page) => ({ ...page, elements: [...page.elements, copy] }))
    setSelectedId(copy.id)
  }

  const changeLayer = (elementId: string, direction: 'front' | 'back') => {
    if (!activePage) return
    const zs = activePage.elements.map((element) => element.z)
    const next = direction === 'front' ? Math.max(...zs, 0) + 1 : Math.min(...zs, 0) - 1
    updateElement(elementId, { z: next })
  }

  const addPage = () => {
    if (!notebook) return
    const page = createPage({
      date: activePage?.date ?? new Date().toISOString().slice(0, 10),
      category: activePage?.category ?? 'Souvenir',
      background: activePage?.background ?? 'plain',
    })
    store.updateNotebook(notebook.id, (current) => ({ ...current, pages: [...current.pages, page] }))
    setPageIndex(pages.length)
    setSelectedId(null)
    if (!wide) setInspectorOpen(false)
    toast('Nouvelle page ajoutée.')
  }

  const duplicatePage = () => {
    if (!notebook || !activePage) return
    const now = new Date().toISOString()
    const copy: Page = {
      ...activePage,
      id: uid('page'),
      title: activePage.title ? `${activePage.title} (copie)` : '',
      createdAt: now,
      updatedAt: now,
      elements: activePage.elements.map((element) => ({
        ...element,
        id: uid('el'),
        createdAt: now,
      })),
    }
    const insertAt = pageIndex + 1
    store.updateNotebook(notebook.id, (current) => {
      const nextPages = [...current.pages]
      nextPages.splice(insertAt, 0, copy)
      return { ...current, pages: nextPages }
    })
    setPageIndex(insertAt)
    setSelectedId(null)
    toast('Page dupliquée.')
  }

  const deletePage = () => {
    if (!notebook || !activePage) return
    if (notebook.pages.length <= 1) {
      toast('Un carnet doit conserver au moins une page.', 'warning')
      return
    }
    const index = pageIndex
    store.updateNotebook(notebook.id, (current) => ({
      ...current,
      pages: current.pages.filter((_, pageIdx) => pageIdx !== index),
    }))
    setPageIndex(Math.max(0, index - 1))
    setSelectedId(null)
    toast('Page supprimée.')
  }

  const openDrawing = (element?: PageElement) => {
    setDrawing({
      open: true,
      elementId: element?.id,
      pageIndex,
    })
  }

  const onDrawingSaved = (assetId: string) => {
    if (!drawing) return
    const target = drawing.pageIndex
    if (drawing.elementId) {
      store.updateNotebook(notebookId, (current) => ({
        ...current,
        pages: current.pages.map((page, index) =>
          index === target
            ? {
                ...page,
                updatedAt: new Date().toISOString(),
                elements: page.elements.map((element) =>
                  element.id === drawing.elementId ? { ...element, assetId } : element,
                ),
              }
            : page,
        ),
      }))
    } else {
      const targetPage = pages[target]
      if (!targetPage) return
      const width = 0.58
      const height = (width * 1000) / (1.4 * 1414)
      const element = createElement(
        'drawing',
        { assetId, w: width, h: height, x: 0.2, y: 0.24, rotation: -0.5 },
        nextZ(targetPage),
      )
      updatePage(target, (page) => ({ ...page, elements: [...page.elements, element] }))
      setPageIndex(target)
      setSelectedId(element.id)
    }
    setDrawing(null)
    toast('Dessin ajouté à la page.')
  }

  const toggleEdit = () => {
    if (editMode) {
      setEditMode(false)
      setSelectedId(null)
      setInspectorOpen(false)
      void store.flush()
    } else {
      setEditMode(true)
      setFocusMode(false)
      setSelectedId(null)
      if (!wide) setInspectorOpen(false)
    }
  }

  const enterFocus = async () => {
    setFocusMode(true)
    setEditMode(false)
    setSelectedId(null)
    setInspectorOpen(false)
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.()
    } catch {
      // Le mode immersif fonctionne aussi sans l’API plein écran.
    }
  }

  const exitFocus = async () => {
    setFocusMode(false)
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
    } catch {
      // Ignore.
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      if (event.key === 'Escape') {
        if (focusMode) {
          void exitFocus()
          return
        }
        if (selectedId) {
          setSelectedId(null)
          return
        }
        if (inspectorOpen) setInspectorOpen(false)
        return
      }
      if (typing) return
      if (!editMode) {
        if (event.key === 'ArrowRight') goNext()
        if (event.key === 'ArrowLeft') goPrev()
      }
      if (editMode && selectedId && (event.key === 'Delete' || event.key === 'Backspace')) {
        event.preventDefault()
        deleteElement(selectedId)
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'e') {
        event.preventDefault()
        toggleEdit()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }) // handlers intentionally re-bound to latest state

  const handleDrop = (event: DragEvent) => {
    event.preventDefault()
    dragDepth.current = 0
    setDragOver(false)
    const files = Array.from(event.dataTransfer.files ?? []).filter((file) => file.type.startsWith('image/'))
    if (!files.length) return
    if (!editMode) setEditMode(true)
    void importPhotos(files)
  }

  if (!store.ready) {
    return (
      <div className="screen-loading">
        <Spinner size={22} />
        <span>Ouverture du carnet…</span>
      </div>
    )
  }

  if (!notebook) {
    return (
      <div className="screen-loading">
        <p>Ce carnet n’existe plus.</p>
        <button type="button" className="btn btn-primary" onClick={onBack}>
          Retour à la bibliothèque
        </button>
      </div>
    )
  }

  if (!activePage) return null

  const base = spread ? pageIndex - (pageIndex % 2) : pageIndex
  const canPrev = spread ? base > 0 : pageIndex > 0
  const canNext = spread ? base + 2 < notebook.pages.length : pageIndex < notebook.pages.length - 1
  const rangeLabel =
    !spread || notebook.pages.length === 1 || base + 2 > notebook.pages.length
      ? `Page ${pageIndex + 1}`
      : `Pages ${base + 1}–${Math.min(base + 2, notebook.pages.length)}`
  const saveLabel =
    store.saveState === 'saving'
      ? 'Enregistrement…'
      : store.saveState === 'error'
        ? 'Sauvegarde impossible'
        : store.lastSaved
          ? `Enregistré ${formatUpdated(store.lastSaved)}`
          : 'Enregistré'

  return (
    <div className={cx('notebook-screen', focusMode && 'is-focus', editMode && 'is-editing')}>
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={onPhotoChange}
      />

      <header className="notebook-topbar">
        <button type="button" className="back-button" onClick={() => void (async () => { await store.flush(); onBack() })()}>
          <ArrowLeft size={18} strokeWidth={1.7} />
          <span>Bibliothèque</span>
        </button>
        <div className="notebook-identity">
          <div className="notebook-mini-cover">
            <Cover notebook={notebook} assets={store.assets} fixedWidth={42} />
          </div>
          <div className="notebook-identity-text">
            <h1>{notebook.title}</h1>
            <p>
              {formatDate(notebook.createdAt)} · {stats?.pages} pages
            </p>
          </div>
        </div>
        <div className="notebook-actions">
          <div className={cx('save-status', `save-${store.saveState}`)} title={saveLabel}>
            <span className={cx('save-dot', store.saveState === 'saving' && 'is-saving')} />
            <span className="save-label">{saveLabel}</span>
          </div>
          <button
            type="button"
            className={cx('btn btn-edit', editMode && 'is-active')}
            onClick={toggleEdit}
          >
            {editMode ? <Check size={16} strokeWidth={1.8} /> : <PenLine size={16} strokeWidth={1.7} />}
            {editMode ? 'Terminer' : 'Modifier'}
          </button>
          <button
            type="button"
            className="icon-button topbar-icon icon-map"
            onClick={onOpenMap}
            title="Carte des souvenirs"
            aria-label="Carte des souvenirs"
          >
            <MapIcon size={18} strokeWidth={1.6} />
          </button>
          <button
            type="button"
            className="icon-button topbar-icon icon-search-top"
            onClick={onOpenSearch}
            title="Rechercher"
            aria-label="Rechercher"
          >
            <Search size={18} strokeWidth={1.7} />
          </button>
          <button
            type="button"
            className="icon-button topbar-icon icon-pages"
            onClick={() => setPagesOpen(true)}
            title="Toutes les pages"
            aria-label="Toutes les pages"
          >
            <LayoutGrid size={18} strokeWidth={1.6} />
          </button>
          {editMode && !wide ? (
            <button
              type="button"
              className="icon-button topbar-icon icon-settings-top"
              onClick={() => setInspectorOpen(true)}
              title="Réglages de la page"
              aria-label="Réglages de la page"
            >
              <SlidersHorizontal size={17} strokeWidth={1.7} />
            </button>
          ) : null}
          <button
            type="button"
            className="icon-button topbar-icon icon-focus"
            onClick={() => void enterFocus()}
            title="Mode plein écran"
            aria-label="Mode plein écran"
          >
            <Maximize2 size={17} strokeWidth={1.7} />
          </button>
          <div className="menu-wrap">
            <button
              type="button"
              className="icon-button topbar-icon"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Plus d’actions"
            >
              <MoreHorizontal size={19} strokeWidth={1.7} />
            </button>
            {menuOpen ? (
              <div className="menu menu-right" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    setCoverOpen(true)
                  }}
                >
                  <PenLine size={15} strokeWidth={1.7} /> Renommer et habiller
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    setExportOpen(true)
                  }}
                >
                  <Download size={15} strokeWidth={1.7} /> Exporter en PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    void enterFocus()
                  }}
                >
                  <Maximize2 size={15} strokeWidth={1.7} /> Mode plein écran
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    const copy = store.duplicateNotebook(notebook.id)
                    if (copy) {
                      toast(`« ${copy.title} » a été créé.`)
                      window.setTimeout(() => {
                        // Ouvre immédiatement la copie.
                        window.location.hash = `#/carnet/${copy.id}/0`
                      }, 120)
                    }
                  }}
                >
                  <Copy size={15} strokeWidth={1.7} /> Dupliquer le carnet
                </button>
                <div className="menu-separator" />
                <button
                  type="button"
                  className="menu-danger"
                  onClick={() => {
                    setMenuOpen(false)
                    setDeleteOpen(true)
                  }}
                >
                  <Trash2 size={15} strokeWidth={1.7} /> Supprimer le carnet
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <div
        className={cx('notebook-body', editMode && wide && 'with-inspector')}
        onDragEnter={(event) => {
          event.preventDefault()
          dragDepth.current += 1
          if (event.dataTransfer.types.includes('Files')) setDragOver(true)
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={() => {
          dragDepth.current = Math.max(0, dragDepth.current - 1)
          if (dragDepth.current === 0) setDragOver(false)
        }}
        onDrop={handleDrop}
      >
        <main className="reader">
          <div className="reader-book">
            <Book
              notebook={notebook}
              assets={store.assets}
              index={pageIndex}
              spread={spread && notebook.pages.length > 1}
              editable={editMode}
              selectedId={selectedId}
              onIndexChange={(index) => {
                clearSelection()
                setPageIndex(index)
              }}
              onSelectPage={(index) => {
                setPageIndex(index)
                if (!editMode) setSelectedId(null)
              }}
              onSelectElement={selectElement}
              onChangeElement={(targetPage, elementId, patch) => {
                updatePage(targetPage, (page) => ({
                  ...page,
                  elements: page.elements.map((element) =>
                    element.id === elementId ? { ...element, ...patch } : element,
                  ),
                }))
              }}
              onBeforePageTurn={clearSelection}
            />
          </div>

          <div className="reader-controls">
            <div className="reader-nav">
              <button
                type="button"
                className="nav-arrow"
                onClick={goPrev}
                disabled={!canPrev}
                aria-label="Page précédente"
              >
                <ChevronLeft size={20} strokeWidth={1.6} />
              </button>
              <button type="button" className="page-indicator" onClick={() => setPagesOpen(true)}>
                <span>{rangeLabel}</span>
                <small>sur {notebook.pages.length}</small>
              </button>
              <button
                type="button"
                className="nav-arrow"
                onClick={goNext}
                disabled={!canNext}
                aria-label="Page suivante"
              >
                <ChevronRight size={20} strokeWidth={1.6} />
              </button>
              {editMode ? (
                <button type="button" className="nav-add-page" onClick={addPage} title="Ajouter une page">
                  <Plus size={17} strokeWidth={1.8} />
                  <span>Page</span>
                </button>
              ) : null}
            </div>
            {editMode ? (
              <NotebookToolbar
                onAdd={addElement}
                onPhoto={() => photoInputRef.current?.click()}
                onDrawing={() => openDrawing()}
                onStylus={() => setStylusOpen(true)}
                onSticker={() => addElement('sticker')}
                onMap={() => setMapPickerOpen(true)}
                onSettings={() => setInspectorOpen(true)}
                onMoodboard={notebook.kind === 'inspiration' ? () => setMoodboardOpen(true) : undefined}
              />
            ) : null}
          </div>
        </main>

        {editMode && (wide || inspectorOpen) ? (
          <>
            {!wide ? (
              <button
                type="button"
                className="inspector-backdrop"
                onClick={() => setInspectorOpen(false)}
                aria-label="Fermer les réglages"
              />
            ) : null}
            <div className={cx('inspector-dock', wide && 'is-docked', !wide && 'is-sheet')}>
              <Inspector
                page={activePage}
                pageIndex={pageIndex}
                notebook={notebook}
                assets={store.assets}
                selected={selectedElement}
                onClose={() => {
                  setSelectedId(null)
                  setInspectorOpen(false)
                }}
                onUpdateElement={updateElement}
                onUpdatePage={updateActivePage}
                onDeleteElement={deleteElement}
                onDuplicateElement={duplicateElement}
                onLayer={changeLayer}
                onDeletePage={deletePage}
                onDuplicatePage={duplicatePage}
                onAddMapFromPage={addMapFromPage}
                onEditDrawing={(element) => openDrawing(element)}
              />
            </div>
          </>
        ) : null}
      </div>

      {focusMode ? (
        <div className="focus-chrome">
          <button type="button" className="focus-exit" onClick={() => void exitFocus()}>
            <Minimize2 size={16} strokeWidth={1.7} /> Quitter
          </button>
          <div className="focus-title">{notebook.title}</div>
          <div className="focus-page">
            {rangeLabel} <span>sur {notebook.pages.length}</span>
          </div>
        </div>
      ) : null}

      {importing ? (
        <div className="import-banner">
          <Loader2 size={16} className="spin" />
          Import des photos en cours…
        </div>
      ) : null}

      {mapBusy ? (
        <div className="import-banner">
          <Loader2 size={16} className="spin" />
          Création de l’extrait de carte…
        </div>
      ) : null}

      {dragOver && editMode ? (
        <div className="drop-overlay">
          <div className="drop-card">
            <Plus size={24} strokeWidth={1.5} />
            <strong>Déposez vos photos</strong>
            <span>Elles seront ajoutées à la page {pageIndex + 1}</span>
          </div>
        </div>
      ) : null}

      <PagesPanel
        open={pagesOpen}
        onClose={() => setPagesOpen(false)}
        notebook={notebook}
        assets={store.assets}
        activeIndex={pageIndex}
        onSelectPage={(index) => {
          setPageIndex(index)
          setSelectedId(null)
        }}
        onAddPage={() => {
          addPage()
          setPagesOpen(false)
        }}
      />

      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        notebook={notebook}
        assets={store.assets}
      />

      <NotebookDialog
        open={coverOpen}
        onClose={() => setCoverOpen(false)}
        notebook={notebook}
      />

      <DrawingModal
        open={Boolean(drawing?.open)}
        onClose={() => setDrawing(null)}
        initialAssetId={drawing?.elementId ? activePage.elements.find((element) => element.id === drawing.elementId)?.assetId : undefined}
        onSaved={onDrawingSaved}
      />

      <StylusPad
        open={stylusOpen}
        onClose={() => setStylusOpen(false)}
        page={activePage}
        assets={store.assets}
        pageNumber={pageIndex + 1}
        onSaved={(assetId) => {
          updatePage(pageIndex, (page) => ({
            ...page,
            sketches: [...(page.sketches ?? []), assetId],
          }))
          toast('Annotation ajoutée à la page.')
        }}
      />

      <MoodboardStudio
        open={moodboardOpen}
        onClose={() => setMoodboardOpen(false)}
        targetNotebook={notebook}
        onCreated={(_, index) => {
          if (typeof index === 'number') setPageIndex(index)
          setSelectedId(null)
        }}
      />

      <PlacePicker
        open={mapPickerOpen}
        initial={activePage.place}
        onClose={() => setMapPickerOpen(false)}
        title="Choisir le lieu de l’extrait de carte"
        onSelect={(place) => void addMapFrom(place, pageIndex)}
      />

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        eyebrow="Action définitive"
        title="Supprimer ce carnet ?"
        width="460px"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setDeleteOpen(false)}>
              Conserver
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                setDeleteOpen(false)
                void (async () => {
                  await store.deleteNotebook(notebook.id)
                  toast(`« ${notebook.title} » a été supprimé.`)
                  onBack()
                })()
              }}
            >
              <Trash2 size={16} strokeWidth={1.7} /> Supprimer
            </button>
          </>
        }
      >
        <p className="modal-copy">
          Toutes les pages, photos et lieux de « {notebook.title} » seront retirés de cet appareil.
          Cette action est définitive.
        </p>
      </Modal>
    </div>
  )
}
